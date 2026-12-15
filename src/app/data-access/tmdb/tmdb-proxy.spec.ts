import handler from '../../../../api/tmdb/[...]';

describe('TMDB Vercel proxy', () => {
  const globalWithProcess = globalThis as unknown as { process: { env: Record<string, string | undefined> } };
  const originalToken = globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];

  afterEach(() => {
    if (originalToken === undefined) delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    else globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = originalToken;
  });

  it('rejects unsupported methods and endpoints', async () => {
    const methodResponse = await handler.fetch(new Request('https://moviemate.test/api/tmdb/movie/popular', { method: 'POST' }));
    expect(methodResponse.status).toBe(405);

    const endpointResponse = await handler.fetch(new Request('https://moviemate.test/api/tmdb/config'));
    expect(endpointResponse.status).toBe(400);
  });

  it('rejects requests when the server environment is not configured', async () => {
    delete globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'];
    const response = await handler.fetch(new Request('https://moviemate.test/api/tmdb/[...]?path=movie%2Fpopular'));

    expect(response.status).toBe(500);
    expect(await response.text()).toContain('not configured');
  });

  it('forwards an allowed request and upstream response without exposing the token', async () => {
    globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = 'server-only-test-token';
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () => '{"results":[]}',
    });
    vi.stubGlobal('fetch', fetchMock);
    const response = await handler.fetch(new Request('https://moviemate.test/api/tmdb/[...]?path=discover%2Fmovie&page=2&with_genres=18%7C35'));

    expect(response.status).toBe(200);
    expect(await response.clone().text()).toBe('{"results":[]}');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/discover/movie?page=2&with_genres=18%7C35',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer server-only-test-token' }) }),
    );
    expect(await response.text()).not.toContain('server-only-test-token');
    vi.unstubAllGlobals();
  });

  it('returns a safe gateway error when TMDB cannot be reached', async () => {
    globalWithProcess.process.env['TMDB_READ_ACCESS_TOKEN'] = 'server-only-test-token';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('upstream unavailable')));

    const response = await handler.fetch(new Request('https://moviemate.test/api/tmdb/[...]?path=movie%2Fpopular'));

    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('server-only-test-token');
    vi.unstubAllGlobals();
  });
});
