import { TestBed } from '@angular/core/testing';
import { RatingService } from '../ratings/rating.service';
import { MovieRating } from '../ratings/rating.models';
import { WatchedHistoryService } from '../watched-history/watched-history.service';
import { WatchedMovie } from '../watched-history/watched-history.models';
import { WatchlistService } from '../watchlist/watchlist.service';
import { WatchlistMovie } from '../watchlist/watchlist.models';
import { UserDataBackupService } from './user-data-backup.service';

describe('UserDataBackupService', () => {
  const watchlistMovie: WatchlistMovie = {
    id: 10, title: 'Watchlist film', posterPath: '/watch.jpg', releaseDate: '2020-01-01', rating: 7.5,
  };
  const watchedMovie: WatchedMovie = {
    id: 20, title: 'Watched film', posterPath: '/seen.jpg', releaseYear: 2019, rating: 8,
  };
  const rating: MovieRating = {
    movieId: 30, title: 'Rated film', rating: 9,
    genres: ['Drama'], keywords: ['family'], directors: ['Director'],
    actors: ['Actor'], releaseYear: 2021, tmdbAverage: 7.4,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function createServices() {
    TestBed.configureTestingModule({
      providers: [UserDataBackupService, WatchlistService, WatchedHistoryService, RatingService],
    });
    return {
      backup: TestBed.inject(UserDataBackupService),
      watchlist: TestBed.inject(WatchlistService),
      history: TestBed.inject(WatchedHistoryService),
      ratings: TestBed.inject(RatingService),
    };
  }

  it('exports and restores watchlist, watched history and personal ratings', () => {
    const source = createServices();
    source.watchlist.addMovie(watchlistMovie);
    source.history.addMovie(watchedMovie);
    source.ratings.importRatings([rating]);
    const file = source.backup.exportJson();

    localStorage.clear();
    TestBed.resetTestingModule();
    const restored = createServices();
    const result = restored.backup.importJson(file);

    expect(result).toEqual({
      success: true,
      imported: { watchlist: 1, watchedHistory: 1, ratings: 1 },
    });
    expect(restored.watchlist.movies()).toEqual([watchlistMovie]);
    expect(restored.history.movies()).toEqual([watchedMovie]);
    expect(restored.ratings.ratings()).toEqual([rating]);
  });

  it('validates the complete backup before importing any section', () => {
    const services = createServices();
    const invalidBackup = {
      format: 'moviemate-backup',
      version: 1,
      exportedAt: '2026-12-27T00:00:00.000Z',
      watchlist: [watchlistMovie],
      watchedHistory: [watchedMovie],
      ratings: [{ ...rating, rating: 11 }],
    };

    const result = services.backup.importJson(JSON.stringify(invalidBackup));

    expect(result.success).toBe(false);
    expect(services.watchlist.movies()).toEqual([]);
    expect(services.history.movies()).toEqual([]);
    expect(services.ratings.ratings()).toEqual([]);
  });

  it('merges without replacing existing records and skips duplicate IDs', () => {
    const services = createServices();
    services.watchlist.addMovie({ ...watchlistMovie, title: 'Existing title' });
    const backup = {
      format: 'moviemate-backup',
      version: 1,
      exportedAt: '2026-12-27T00:00:00.000Z',
      watchlist: [watchlistMovie],
      watchedHistory: [watchedMovie, watchedMovie],
      ratings: [rating],
    };

    const result = services.backup.importJson(JSON.stringify(backup));

    expect(result).toEqual({
      success: true,
      imported: { watchlist: 0, watchedHistory: 1, ratings: 1 },
    });
    expect(services.watchlist.movies()[0].title).toBe('Existing title');
    expect(services.history.movies()).toEqual([watchedMovie]);
  });

  it('continues to import legacy watchlist-only JSON files', () => {
    const services = createServices();

    const result = services.backup.importJson(JSON.stringify([watchlistMovie]));

    expect(result).toEqual({
      success: true,
      imported: { watchlist: 1, watchedHistory: 0, ratings: 0 },
    });
    expect(services.watchlist.movies()).toEqual([watchlistMovie]);
  });
});
