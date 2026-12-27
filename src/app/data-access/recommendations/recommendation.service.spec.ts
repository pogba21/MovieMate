import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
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

  it('continues gathering candidates when an individual TMDB page fails', () => {
    const requestedPages: number[] = [];
    const getPopularMoviesPage = (page: number) => {
      requestedPages.push(page);
      return page === 1
        ? of([{ id: 101, title: 'Candidate', overview: '', posterUrl: null, releaseYear: 2024, voteAverage: 7 }])
        : throwError(() => new Error('Page unavailable'));
    };
    const service = configure({
      getPopularMoviesPage,
      getCategoryMovies: () => throwError(() => new Error('Top rated unavailable')),
      discoverMovies: () => throwError(() => new Error('Discover unavailable')),
      getMovieDetails: () => throwError(() => new Error('Details unavailable')),
    });

    service.refresh();

    expect(requestedPages).toEqual([1, 2, 3, 4, 5]);
    expect(service.loading()).toBe(false);
    expect(service.errorMessage()).toBeNull();
  });

  it('fetches recommendation candidate pages with a maximum of four requests in flight', () => {
    const pending: Subject<readonly never[]>[] = [];
    let active = 0;
    let maxActive = 0;
    const request = () => new Observable<readonly never[]>((subscriber) => {
      active++;
      maxActive = Math.max(maxActive, active);
      const subject = new Subject<readonly never[]>();
      pending.push(subject);
      const subscription = subject.subscribe({
        next: (value) => subscriber.next(value),
        error: (error) => subscriber.error(error),
        complete: () => subscriber.complete(),
      });
      return () => { active--; subscription.unsubscribe(); };
    });
    const service = configure({
      getPopularMoviesPage: request,
      getCategoryMovies: request,
      discoverMovies: request,
    });

    service.refresh();
    expect(pending.length).toBe(4);
    expect(maxActive).toBe(4);

    while (pending.length) {
      const batch = pending.splice(0);
      batch.forEach((subject) => { subject.next([]); subject.complete(); });
    }

    expect(service.loading()).toBe(false);
    expect(maxActive).toBe(4);
  });

  it('exposes TMDB retrieval failures as a user-facing error', () => {
    const service = configure({ getPopularMoviesPage: () => throwError(() => new Error('TMDB unavailable')), getCategoryMovies: () => throwError(() => new Error('TMDB unavailable')), discoverMovies: () => throwError(() => new Error('TMDB unavailable')) });
    service.refresh();

    expect(service.loading()).toBe(false);
    expect(service.errorMessage()).toBe('TMDB could not load recommendation candidates. Please try again.');
  });
});
