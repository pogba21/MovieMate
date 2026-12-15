import handler from '../../../../api/tmdb/[...]';

interface MockResponse {
  statusCode: number;
  body: string;
  headers: Record<string, string>;
  status(code: number): MockResponse;
  json(value: unknown): void;
  setHeader(name: string, value: string): MockResponse;
  end(value?: string): void;
}

describe('TMDB Vercel proxy', () => {
  const globalWithProcess = globalThis as unknown as { process: { env: Record<string, string | undefined> } };
  const originalToken = globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];

  afterEach(() => {
    if (originalToken === undefined) delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    else globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = originalToken;
  });

  it('rejects unsupported methods and endpoints', async () => {
    const methodResponse = createResponse();
    await handler({ method: 'POST', url: '/api/tmdb/movie/popular' }, methodResponse);
    expect(methodResponse.statusCode).toBe(405);

    const endpointResponse = createResponse();
    await handler({ method: 'GET', url: '/api/tmdb/config' }, endpointResponse);
    expect(endpointResponse.statusCode).toBe(400);
  });

  it('rejects requests when the server environment is not configured', async () => {
    delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    const response = createResponse();

    await handler({ method: 'GET', url: '/api/tmdb/movie/popular' }, response);

    expect(response.statusCode).toBe(500);
    expect(response.body).toContain('not configured');
  });

  it('forwards an allowed request and upstream response without exposing the token', async () => {
    globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = 'server-only-test-token';
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => '{"results":[]}',
    });
    vi.stubGlobal('fetch', fetchMock);
    const response = createResponse();

    await handler({
      method: 'GET',
      url: '/api/tmdb/[...]?path=discover%2Fmovie&page=2&with_genres=18%7C35',
      query: { path: 'discover/movie' },
    }, response);

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('{"results":[]}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/discover/movie?page=2&with_genres=18%7C35',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer server-only-test-token' }) }),
    );
    expect(response.body).not.toContain('server-only-test-token');
    vi.unstubAllGlobals();
  });

  it('resolves the Vercel splat route from request.query.path', async () => {
    delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    const response = createResponse();

    await handler({
      method: 'GET',
      url: '/api/tmdb/[...]?path=movie%2Fpopular',
      query: { path: 'movie/popular' },
    }, response);

    expect(response.statusCode).toBe(500);
    expect(response.body).toContain('not configured');
  });
});

function createResponse(): MockResponse {
  const response: MockResponse = {
    statusCode: 200,
    body: '',
    headers: {},
    status(code) {
      response.statusCode = code;
      return response;
    },
    json(value) {
      response.body = JSON.stringify(value);
    },
    setHeader(name, value) {
      response.headers[name] = value;
      return response;
    },
    end(value = '') {
      response.body = value;
    },
  };
  return response;
}
