import { TestBed } from '@angular/core/testing';
import { WatchlistMovie } from './watchlist.models';
import { WatchlistService } from './watchlist.service';

describe('WatchlistService', () => {
  const firstMovie: WatchlistMovie = {
    id: 101,
    title: 'Test Film',
    posterPath: '/poster.jpg',
    releaseDate: '2025-02-03',
    rating: 8.4,
  };

  beforeEach(() => {
    localStorage.clear();
  });

  function createService(): WatchlistService {
    TestBed.configureTestingModule({ providers: [WatchlistService] });
    return TestBed.inject(WatchlistService);
  }

  it('persists valid movies and prevents duplicate IDs', () => {
    const service = createService();

    expect(service.addMovie(firstMovie)).toBe(true);
    expect(service.addMovie(firstMovie)).toBe(false);
    expect(service.movies()).toEqual([firstMovie]);
    expect(JSON.parse(localStorage.getItem('moviemate.watchlist.v1') ?? 'null')).toEqual([firstMovie]);
  });

  it('ignores corrupted localStorage data safely', () => {
    localStorage.setItem('moviemate.watchlist.v1', '{not-json');

    expect(createService().movies()).toEqual([]);
  });

  it('rejects invalid imports without changing the existing watchlist', () => {
    const service = createService();
    service.addMovie(firstMovie);

    const result = service.importJson(JSON.stringify([{ ...firstMovie, id: -1 }]));

    expect('message' in result).toBe(true);
    expect(service.movies()).toEqual([firstMovie]);
  });

  it('merges valid imports without duplicates', () => {
    const service = createService();
    service.addMovie(firstMovie);
    const secondMovie = { ...firstMovie, id: 202, title: 'Second Film' };

    const result = service.importJson(JSON.stringify([firstMovie, secondMovie, secondMovie]));

    expect(result).toEqual({ importedCount: 1, totalCount: 2 });
    expect(service.movies()).toEqual([firstMovie, secondMovie]);
  });
});
