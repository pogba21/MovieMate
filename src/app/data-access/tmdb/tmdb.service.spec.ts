import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TmdbService, TmdbServiceError } from './tmdb.service';

describe('TmdbService', () => {
  let service: TmdbService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TmdbService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TmdbService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads popular movies with bearer authentication and maps the response', () => {
    let result: readonly unknown[] = [];

    service.getPopularMovies().subscribe((movies) => (result = movies));
    http.expectOne('/config/tmdb-config.local.json').flush({ readAccessToken: 'unit-test-token' });
    const request = http.expectOne('https://api.themoviedb.org/3/movie/popular');

    expect(request.request.headers.get('Authorization')).toBe('Bearer unit-test-token');
    request.flush({
      page: 1,
      total_pages: 1,
      total_results: 1,
      results: [
        {
          id: 101,
          title: 'Test Film',
          overview: 'A test overview',
          poster_path: '/poster.jpg',
          release_date: '2025-02-03',
          vote_average: 8.4,
        },
      ],
    });

    expect(result).toEqual([
      {
        id: 101,
        title: 'Test Film',
        overview: 'A test overview',
        posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
        releaseYear: 2025,
        voteAverage: 8.4,
      },
    ]);
  });

  it('reports a configuration error when the local config is unavailable', () => {
    let error: unknown;
    service.getPopularMovies().subscribe({ error: (requestError: unknown) => (error = requestError) });
    http.expectOne('/config/tmdb-config.local.json').flush('', { status: 404, statusText: 'Not Found' });

    expect(error).toBeInstanceOf(TmdbServiceError);
    expect((error as TmdbServiceError).kind).toBe('configuration');
  });

  it('loads movie details with credits and maps director and cast data', () => {
    let result: unknown;

    service.getMovieDetails(101).subscribe((details) => (result = details));
    http.expectOne('/config/tmdb-config.local.json').flush({ readAccessToken: 'unit-test-token' });
    const request = http.expectOne((request) => request.url === 'https://api.themoviedb.org/3/movie/101');

    expect(request.request.params.get('append_to_response')).toBe('credits,keywords');
    expect(request.request.headers.get('Authorization')).toBe('Bearer unit-test-token');
    request.flush({
      id: 101,
      title: 'Test Film',
      original_title: 'Test Film Original',
      overview: 'A test overview',
      poster_path: '/poster.jpg',
      backdrop_path: '/backdrop.jpg',
      release_date: '2025-02-03',
      runtime: 125,
      vote_average: 8.4,
      genres: [{ id: 18, name: 'Drama' }],
      production_companies: [{ id: 1, name: 'Test Pictures' }],
      credits: {
        crew: [{ id: 2, name: 'Test Director', job: 'Director', department: 'Directing' }],
        cast: [{ id: 3, name: 'Test Actor', character: 'Lead', profile_path: '/actor.jpg', order: 0 }],
      },
      keywords: { keywords: [{ id: 1, name: 'arrival' }] },
    });

    expect(result).toEqual({
      id: 101,
      title: 'Test Film',
      overview: 'A test overview',
      posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      releaseYear: 2025,
      voteAverage: 8.4,
      originalTitle: 'Test Film Original',
      backdropUrl: 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
      releaseDate: '2025-02-03',
      runtimeMinutes: 125,
      genres: ['Drama'],
      director: 'Test Director',
      cast: [{ id: 3, name: 'Test Actor', character: 'Lead', profileUrl: 'https://image.tmdb.org/t/p/w185/actor.jpg' }],
      productionCompanies: ['Test Pictures'],
      keywords: ['arrival'],
    });
  });
});
