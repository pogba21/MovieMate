import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, concatMap, finalize, from, map, mergeMap, of, toArray } from 'rxjs';
import { PreferenceProfileService } from '../preferences/preference-profile.service';
import { RatingService } from '../ratings/rating.service';
import { TmdbService } from '../tmdb/tmdb.service';
import { Movie } from '../tmdb/tmdb.models';
import { WatchedHistoryService } from '../watched-history/watched-history.service';
import { WatchlistService } from '../watchlist/watchlist.service';
import { buildRecommendations, ScoredRecommendation } from './recommendation-engine';

const genreIds: Readonly<Record<string, number>> = {
  action: 28, adventure: 12, animation: 16, comedy: 35, crime: 80, documentary: 99, drama: 18,
  family: 10751, fantasy: 14, history: 36, horror: 27, music: 10402, mystery: 9648, romance: 10749,
  'science fiction': 878, thriller: 53, war: 10752, western: 37,
};

@Injectable({ providedIn: 'root' })
export class RecommendationService {
  private readonly tmdb = inject(TmdbService);
  private readonly profileService = inject(PreferenceProfileService);
  private readonly ratingService = inject(RatingService);
  private readonly watchedHistory = inject(WatchedHistoryService);
  private readonly watchlist = inject(WatchlistService);
  private requestInFlight = false;
  private loaded = false;

  readonly recommendations = signal<readonly ScoredRecommendation[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly coldStart = computed(() => !this.profileService.profile().isReliable);

  refresh(force = false): void {
    if (this.requestInFlight || (this.loaded && !force)) return;

    this.requestInFlight = true;
    this.loaded = false;
    this.loading.set(true);
    this.errorMessage.set(null);
    const profile = this.profileService.profile();
    const excludedIds = this.excludedIds();

    this.candidateRequests(profile.isReliable).pipe(
      map((movies) => this.uniqueMovies(movies).filter((movie) => !excludedIds.has(movie.id)).slice(0, 30)),
      concatMap((movies) => from(movies).pipe(
        mergeMap((movie) => this.tmdb.getMovieDetails(movie.id).pipe(catchError(() => EMPTY)), 4),
        toArray(),
      )),
      map((details) => buildRecommendations(details, profile, excludedIds, { maxResults: 8 })),
      catchError((error: unknown) => {
        this.errorMessage.set(error instanceof Error ? error.message : 'Recommendations could not be loaded right now.');
        return from([[] as readonly ScoredRecommendation[]]);
      }),
      finalize(() => {
        this.requestInFlight = false;
        this.loaded = true;
        this.loading.set(false);
      }),
    ).subscribe((recommendations) => this.recommendations.set(recommendations));
  }

  private candidateRequests(personalized: boolean): Observable<readonly Movie[]> {
    const profile = this.profileService.profile();
    const positiveGenres = profile.genres.positive
      .map((item) => genreIds[item.name.toLocaleLowerCase()])
      .filter((id): id is number => id !== undefined)
      .slice(0, 4);
    const requests = personalized
      ? [
        ...(positiveGenres.length ? [1, 2, 3].map((page) => this.tmdb.discoverMovies(page, positiveGenres)) : []),
        ...[1, 2, 3].map((page) => this.tmdb.discoverMovies(page)),
        ...[1, 2, 3].map((page) => this.tmdb.getPopularMoviesPage(page)),
        ...[1, 2].map((page) => this.tmdb.getCategoryMovies('top_rated', page)),
      ]
      : [
        ...[1, 2, 3, 4, 5].map((page) => this.tmdb.getPopularMoviesPage(page)),
        ...[1, 2, 3].map((page) => this.tmdb.getCategoryMovies('top_rated', page)),
      ];

    return from(requests).pipe(
      mergeMap((request) => request.pipe(
        map((movies) => ({ movies, failed: false })),
        catchError(() => of({ movies: [] as readonly Movie[], failed: true })),
      ), 4),
      toArray(),
      map((results) => {
        if (results.length > 0 && results.every((result) => result.failed)) {
          throw new Error('TMDB could not load recommendation candidates. Please try again.');
        }
        return results.flatMap((result) => result.movies);
      }),
    );
  }

  private excludedIds(): ReadonlySet<number> {
    return new Set([
      ...this.watchedHistory.movies().map((movie) => movie.id),
      ...this.ratingService.ratings().map((rating) => rating.movieId),
      ...this.watchlist.movies().map((movie) => movie.id),
    ]);
  }

  private uniqueMovies(movies: readonly Movie[]): Movie[] {
    const ids = new Set<number>();
    return movies.filter((movie) => {
      if (ids.has(movie.id)) return false;
      ids.add(movie.id);
      return true;
    });
  }
}
