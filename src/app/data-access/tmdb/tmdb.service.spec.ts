import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TmdbService } from './tmdb.service';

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

  it('uses the same-origin proxy without sending a browser authorization header', () => {
    let result: readonly unknown[] = [];

    service.getPopularMovies().subscribe((movies) => (result = movies));
    const request = http.expectOne('/api/tmdb/movie/popular');

    expect(request.request.headers.has('Authorization')).toBe(false);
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

  it('requests every Discover category through its supported TMDB endpoint', () => {
    const categories = ['popular', 'top_rated', 'now_playing', 'upcoming'] as const;

    for (const category of categories) {
      service.getCategoryMoviePage(category, 2).subscribe();
      const request = http.expectOne(`/api/tmdb/movie/${category}?page=2`);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({ page: 2, total_pages: 4, total_results: 80, results: [] });
    }
  });

  it('preserves search query parameters through the same-origin proxy', () => {
    service.searchMovies('space opera').subscribe();
    const request = http.expectOne('/api/tmdb/search/movie?query=space%20opera&page=1');

    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ page: 1, total_pages: 1, total_results: 0, results: [] });
  });

  it('supports paginated movie search requests', () => {
    service.searchMovies('space opera', 2).subscribe();
    const request = http.expectOne('/api/tmdb/search/movie?query=space%20opera&page=2');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ page: 2, total_pages: 500, total_results: 10000, results: [] });
  });

  it('preserves TMDB pagination metadata for Discover', () => {
    let result: unknown;

    service.searchMoviePage('space opera', 3).subscribe((page) => (result = page));
    const request = http.expectOne('/api/tmdb/search/movie?query=space%20opera&page=3');
    request.flush({
      page: 3,
      total_pages: 12,
      total_results: 231,
      results: [{
        id: 101,
        title: 'Test Film',
        overview: 'A test overview',
        poster_path: '/poster.jpg',
        release_date: '2025-02-03',
        vote_average: 8.4,
      }],
    });

    expect(result).toEqual({
      page: 3,
      totalPages: 12,
      totalResults: 231,
      results: [{
        id: 101,
        title: 'Test Film',
        overview: 'A test overview',
        posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
        releaseYear: 2025,
        voteAverage: 8.4,
      }],
    });
  });

  it('loads movie details with credits and maps director and cast data', () => {
    let result: unknown;

    service.getMovieDetails(101).subscribe((details) => (result = details));
    const request = http.expectOne((request) => request.url === '/api/tmdb/movie/101');

    expect(request.request.params.get('append_to_response')).toBe('credits,keywords');
    expect(request.request.headers.has('Authorization')).toBe(false);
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
