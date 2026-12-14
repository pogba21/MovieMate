interface VercelRequestLike {
  readonly method?: string;
  readonly url?: string;
}

interface VercelResponseLike {
  status(code: number): VercelResponseLike;
  json(body: unknown): void;
  setHeader(name: string, value: string): VercelResponseLike;
  end(body?: string): void;
}

declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const tmdbBaseUrl = 'https://api.themoviedb.org/3';
const allowedQueryParameters: Readonly<Record<string, readonly string[]>> = {
  '/movie/popular': ['language', 'page', 'region'],
  '/discover/movie': [
    'include_adult', 'include_video', 'language', 'page', 'primary_release_year', 'sort_by', 'vote_count.gte',
    'vote_average.gte', 'with_cast', 'with_genres', 'with_keywords', 'with_original_language', 'year',
  ],
  '/search/movie': ['include_adult', 'language', 'page', 'primary_release_year', 'query', 'region', 'year'],
};

export default async function handler(request: VercelRequestLike, response: VercelResponseLike): Promise<void> {
  if (request.method !== 'GET') {
    response.status(405).json({ error: 'Only GET requests are supported.' });
    return;
  }

  const parsedUrl = new URL(request.url ?? '/', 'http://localhost');
  const endpoint = toTmdbEndpoint(parsedUrl.pathname);
  if (!endpoint) {
    response.status(400).json({ error: 'Unsupported TMDB endpoint.' });
    return;
  }

  const token = process.env['TMDB_READ_ACCESS_TOKEN']?.trim();
  if (!token) {
    response.status(500).json({ error: 'TMDB proxy is not configured.' });
    return;
  }

  const queryError = validateQuery(endpoint, parsedUrl.searchParams);
  if (queryError) {
    response.status(400).json({ error: queryError });
    return;
  }

  if (endpoint === '/search/movie' && !parsedUrl.searchParams.get('query')?.trim()) {
    response.status(400).json({ error: 'A movie search query is required.' });
    return;
  }

  const upstreamUrl = `${tmdbBaseUrl}${endpoint}${parsedUrl.search}`;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const body = await upstream.text();
    response.status(upstream.status).setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json').end(body);
  } catch {
    response.status(502).json({ error: 'TMDB could not be reached.' });
  }
}

function toTmdbEndpoint(pathname: string): string | null {
  const apiPath = pathname.replace(/^\/api\/tmdb/, '') || '/';
  if (apiPath === '/movie/popular' || apiPath === '/discover/movie' || apiPath === '/search/movie') {
    return apiPath;
  }
  if (/^\/movie\/\d+$/.test(apiPath) && Number(apiPath.slice('/movie/'.length)) > 0) {
    return apiPath;
  }
  return null;
}

function validateQuery(endpoint: string, searchParams: URLSearchParams): string | null {
  const parameterNames = endpoint === '/movie/popular' || endpoint === '/discover/movie' || endpoint === '/search/movie'
    ? allowedQueryParameters[endpoint]
    : ['append_to_response', 'language'];
  for (const name of searchParams.keys()) {
    if (!parameterNames.includes(name)) return `Query parameter "${name}" is not supported for this endpoint.`;
  }
  return null;
}
