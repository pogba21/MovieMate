import http from 'node:http';
const token = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
const port = 8787;
const tmdbBaseUrl = 'https://api.themoviedb.org/3';
const allowedQueryParameters = {
  '/movie/popular': new Set(['language', 'page', 'region']),
  '/movie/top_rated': new Set(['language', 'page', 'region']),
  '/movie/now_playing': new Set(['language', 'page', 'region']),
  '/movie/upcoming': new Set(['language', 'page', 'region']),
  '/discover/movie': new Set(['include_adult', 'include_video', 'language', 'page', 'primary_release_year', 'sort_by', 'vote_count.gte', 'vote_average.gte', 'with_cast', 'with_genres', 'with_keywords', 'with_original_language', 'year']),
  '/search/movie': new Set(['include_adult', 'language', 'page', 'primary_release_year', 'query', 'region', 'year']),
};
const server = http.createServer(async (request, response) => {
  if (request.method !== 'GET') { sendJson(response, 405, { error: 'Only GET requests are supported.' }); return; }
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
  const endpoint = url.pathname.replace(/^\/api\/tmdb/, '') || '/';
  const isMovieDetails = /^\/movie\/\d+$/.test(endpoint) && Number(endpoint.slice('/movie/'.length)) > 0;
  const allowed = endpoint in allowedQueryParameters || isMovieDetails;
  if (!allowed) { sendJson(response, 400, { error: 'Unsupported TMDB endpoint.' }); return; }
  if (!token) { sendJson(response, 500, { error: 'TMDB proxy is not configured. Set TMDB_READ_ACCESS_TOKEN.' }); return; }
  const queryParameters = isMovieDetails ? new Set(['append_to_response', 'language']) : allowedQueryParameters[endpoint];
  for (const name of url.searchParams.keys()) {
    if (!queryParameters.has(name)) { sendJson(response, 400, { error: `Query parameter "${name}" is not supported for this endpoint.` }); return; }
  }
  if (endpoint === '/search/movie' && !url.searchParams.get('query')?.trim()) { sendJson(response, 400, { error: 'A movie search query is required.' }); return; }
  try {
    const upstream = await fetch(`${tmdbBaseUrl}${endpoint}${url.search}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
    response.statusCode = upstream.status;
    response.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json');
    response.end(await upstream.text());
  } catch { sendJson(response, 502, { error: 'TMDB could not be reached.' }); }
});
server.listen(port, '127.0.0.1', () => console.log(`MovieMate local TMDB proxy listening on http://localhost:${port}`));
function sendJson(response, statusCode, body) { response.statusCode = statusCode; response.setHeader('Content-Type', 'application/json'); response.end(JSON.stringify(body)); }