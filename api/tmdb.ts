declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

interface VercelRequest { method?: string; url?: string }
interface VercelResponse { statusCode: number; setHeader(name: string, value: string): void; end(body?: string): void }

const tmdbBaseUrl = 'https://api.themoviedb.org/3';
const categoryEndpoints = ['/movie/popular', '/movie/top_rated', '/movie/now_playing', '/movie/upcoming'] as const;
const allowedQueryParameters: Readonly<Record<string, readonly string[]>> = {
  '/movie/popular': ['language', 'page', 'region'],
  '/movie/top_rated': ['language', 'page', 'region'],
  '/movie/now_playing': ['language', 'page', 'region'],
  '/movie/upcoming': ['language', 'page', 'region'],
  '/discover/movie': ['include_adult', 'include_video', 'language', 'page', 'primary_release_year', 'sort_by', 'vote_count.gte', 'vote_average.gte', 'with_cast', 'with_genres', 'with_keywords', 'with_original_language', 'year'],
  '/search/movie': ['include_adult', 'language', 'page', 'primary_release_year', 'query', 'region', 'year'],
};

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  let endpointForLog = 'unknown';
  try {
    if (req.method !== 'GET') { sendJson(res, 405, { error: 'Only GET requests are supported.' }); return; }
    const parsedUrl = new URL(req.url ?? '/', 'https://moviemate.vercel.app');
    const splatPath = parsedUrl.searchParams.get('path')?.trim() || null;
    const endpointPath = splatPath ? `/api/tmdb/${splatPath}` : parsedUrl.pathname;
    const endpoint = toTmdbEndpoint(endpointPath);
    endpointForLog = endpoint ?? endpointPath;
    if (!endpoint) { sendJson(res, 400, { error: 'Unsupported TMDB endpoint.' }); return; }
    const token = process.env['TMDB_READ_ACCESS_TOKEN']?.trim();
    if (!token) {
      console.error('[tmdb-proxy] missing server configuration', { endpoint: endpointForLog });
      sendJson(res, 500, { error: 'TMDB proxy is not configured.' }); return;
    }
    const searchParams = new URLSearchParams(parsedUrl.search);
    searchParams.delete('path');
    const queryError = validateQuery(endpoint, searchParams);
    if (queryError) { sendJson(res, 400, { error: queryError }); return; }
    if (endpoint === '/search/movie' && !searchParams.get('query')?.trim()) {
      sendJson(res, 400, { error: 'A movie search query is required.' }); return;
    }
    const query = searchParams.toString();
    const upstreamUrl = `${tmdbBaseUrl}${endpoint}${query ? `?${query}` : ''}`;
    const upstream = await fetch(upstreamUrl, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
    const body = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json');
    res.end(body);
  } catch (error: unknown) {
    console.error('[tmdb-proxy] request failed', { endpoint: endpointForLog, message: error instanceof Error ? error.message : 'Unknown proxy error' });
    sendJson(res, 502, { error: 'TMDB could not be reached.' });
  }
}
function sendJson(res: VercelResponse, status: number, body: unknown): void {
  res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body));
}
function toTmdbEndpoint(pathname: string): string | null {
  const apiPath = pathname.replace(/^\/api\/tmdb/, '') || '/';
  if (categoryEndpoints.includes(apiPath as (typeof categoryEndpoints)[number])) return apiPath;
  if (apiPath === '/discover/movie' || apiPath === '/search/movie') return apiPath;
  if (/^\/movie\/\d+$/.test(apiPath) && Number(apiPath.slice('/movie/'.length)) > 0) return apiPath;
  return null;
}
function validateQuery(endpoint: string, searchParams: URLSearchParams): string | null {
  const parameterNames = endpoint in allowedQueryParameters ? allowedQueryParameters[endpoint] : ['append_to_response', 'language'];
  for (const name of searchParams.keys()) if (!parameterNames.includes(name)) return `Query parameter "${name}" is not supported for this endpoint.`;
  return null;
}