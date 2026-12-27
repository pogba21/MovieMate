import handler from '../../../../api/tmdb';

describe('TMDB Vercel proxy', () => {
  const globalWithProcess = globalThis as unknown as { process: { env: Record<string, string | undefined> } };
  const originalToken = globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];

  afterEach(() => {
    if (originalToken === undefined) delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    else globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = originalToken;
    vi.unstubAllGlobals();
  });

  async function invoke(url: string, method = 'GET') {
    const headers: Record<string, string> = {};
    let body = '';
    const response = {
      statusCode: 200,
      setHeader(name: string, value: string) { headers[name] = value; },
      end(value = '') { body = value; },
    };
    await handler({ method, url }, response);
    return { status: response.statusCode, headers, body };
  }

  it('rejects unsupported methods and endpoints', async () => {
    expect((await invoke('/api/tmdb/movie/popular', 'POST')).status).toBe(405);
    expect((await invoke('/api/tmdb/config')).status).toBe(400);
  });

  it('rejects requests when the server environment is not configured', async () => {
    delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    const response = await invoke('/api/tmdb?path=movie%2Fpopular');
    expect(response.status).toBe(500);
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
    const response = await invoke('/api/tmdb?path=discover%2Fmovie&page=2&with_genres=18%7C35');
    expect(response.status).toBe(200);
    expect(response.body).toBe('{"results":[]}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/discover/movie?page=2&with_genres=18%7C35',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer server-only-test-token' }) }),
    );
    expect(response.body).not.toContain('server-only-test-token');
  });

  it('returns a safe gateway error when TMDB cannot be reached', async () => {
    globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = 'server-only-test-token';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('upstream unavailable')));
    const response = await invoke('/api/tmdb?path=movie%2Fpopular');
    expect(response.status).toBe(502);
    expect(response.body).not.toContain('server-only-test-token');
  });
});
