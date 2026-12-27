import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { buildPreferenceProfile } from '../preferences/preference-profile';
import { PreferenceProfileService } from '../preferences/preference-profile.service';
import { RatingService } from '../ratings/rating.service';
import { WatchedHistoryService } from '../watched-history/watched-history.service';
import { WatchlistService } from '../watchlist/watchlist.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { RecommendationService } from './recommendation.service';

describe('RecommendationService', () => {
  afterEach(() => TestBed.resetTestingModule());

  function configure(tmdb: Record<string, unknown>): RecommendationService {
    TestBed.configureTestingModule({
      providers: [
        RecommendationService,
        { provide: TmdbService, useValue: tmdb },
        { provide: RatingService, useValue: { ratings: signal([]) } },
        { provide: WatchedHistoryService, useValue: { movies: signal([]) } },
        { provide: WatchlistService, useValue: { movies: signal([]) } },
        { provide: PreferenceProfileService, useValue: { profile: signal(buildPreferenceProfile([])) } },
      ],
    });
    return TestBed.inject(RecommendationService);
  }

  it('handles an empty TMDB candidate pool without throwing', () => {
    const service = configure({ getPopularMoviesPage: () => of([]), getCategoryMovies: () => of([]), discoverMovies: () => of([]) });
    service.refresh();

    expect(service.loading()).toBe(false);
    expect(service.recommendations()).toEqual([]);
    expect(service.errorMessage()).toBeNull();
  });

  it('exposes TMDB retrieval failures as a user-facing error', () => {
    const service = configure({ getPopularMoviesPage: () => throwError(() => new Error('TMDB unavailable')), getCategoryMovies: () => throwError(() => new Error('TMDB unavailable')), discoverMovies: () => throwError(() => new Error('TMDB unavailable')) });
    service.refresh();

    expect(service.loading()).toBe(false);
    expect(service.errorMessage()).toBe('TMDB unavailable');
  });
});
