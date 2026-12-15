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

export default {
  fetch: handleRequest,
};

async function handleRequest(request: Request): Promise<Response> {
  let endpointForLog = 'unknown';

  try {
    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Only GET requests are supported.' }, 405);
    }

    const parsedUrl = new URL(request.url);
    const splatPath = parsedUrl.searchParams.get('path')?.trim() || null;
    const endpointPath = splatPath ? `/api/tmdb/${splatPath}` : parsedUrl.pathname;
    const endpoint = toTmdbEndpoint(endpointPath);
    endpointForLog = endpoint ?? endpointPath;
    if (!endpoint) {
      return jsonResponse({ error: 'Unsupported TMDB endpoint.' }, 400);
    }

    const token = process.env['TMDB_READ_ACCESS_TOKEN']?.trim();
    if (!token) {
      console.error('[tmdb-proxy] missing server configuration', { endpoint: endpointForLog });
      return jsonResponse({ error: 'TMDB proxy is not configured.' }, 500);
    }

    const searchParams = new URLSearchParams(parsedUrl.search);
    searchParams.delete('path');
    const queryError = validateQuery(endpoint, searchParams);
    if (queryError) {
      return jsonResponse({ error: queryError }, 400);
    }

    if (endpoint === '/search/movie' && !searchParams.get('query')?.trim()) {
      return jsonResponse({ error: 'A movie search query is required.' }, 400);
    }

    const query = searchParams.toString();
    const upstreamUrl = `${tmdbBaseUrl}${endpoint}${query ? `?${query}` : ''}`;
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
    });
  } catch (error: unknown) {
    console.error('[tmdb-proxy] request failed', {
      endpoint: endpointForLog,
      message: error instanceof Error ? error.message : 'Unknown proxy error',
    });
    return jsonResponse({ error: 'TMDB could not be reached.' }, 502);
  }
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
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
