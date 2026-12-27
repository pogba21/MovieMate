import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError } from 'rxjs';
import {
  Movie,
  MovieCastMember,
  MovieDetails,
  TmdbMovieDetailsResponse,
  TmdbMoviePageResponse,
  TmdbMovieResult,
} from './tmdb.models';

type TmdbErrorKind = 'configuration' | 'network' | 'api';
export type MovieCategory = 'popular' | 'top_rated' | 'now_playing' | 'upcoming';

export interface MoviePage {
  readonly results: readonly Movie[];
  readonly page: number;
  readonly totalPages: number;
  readonly totalResults: number;
}

export class TmdbServiceError extends Error {
  constructor(readonly kind: TmdbErrorKind, message: string) {
    super(message);
    this.name = 'TmdbServiceError';
  }
}

@Injectable({ providedIn: 'root' })
export class TmdbService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/tmdb';
  private readonly imageUrl = 'https://image.tmdb.org/t/p/w500';
  private readonly moviesCache = new Map<string, Observable<MoviePage>>();
  private readonly detailsCache = new Map<number, Observable<MovieDetails>>();

  getPopularMovies(): Observable<readonly Movie[]> {
    return this.getMovies('/movie/popular');
  }

  getPopularMoviesPage(page: number): Observable<readonly Movie[]> {
    return this.getMovies('/movie/popular', { page: String(page) });
  }

  getCategoryMovies(category: MovieCategory, page = 1): Observable<readonly Movie[]> {
    return this.getCategoryMoviePage(category, page).pipe(map((response) => response.results));
  }

  getCategoryMoviePage(category: MovieCategory, page = 1): Observable<MoviePage> {
    return this.getMoviePage(`/movie/${category}`, { page: String(page) });
  }

  discoverMovies(page: number, genreIds: readonly number[] = []): Observable<readonly Movie[]> {
    return this.discoverMoviePage(page, genreIds).pipe(map((response) => response.results));
  }

  discoverMoviePage(page: number, genreIds: readonly number[] = []): Observable<MoviePage> {
    const params: Record<string, string> = {
      page: String(page),
      sort_by: 'popularity.desc',
      include_adult: 'false',
      language: 'en-US',
    };
    if (genreIds.length) params['with_genres'] = genreIds.join('|');
    return this.getMoviePage('/discover/movie', params);
  }

  searchMovies(query: string, page = 1): Observable<readonly Movie[]> {
    return this.searchMoviePage(query, page).pipe(map((response) => response.results));
  }

  searchMoviePage(query: string, page = 1): Observable<MoviePage> {
    return this.getMoviePage('/search/movie', { query: query.trim(), page: String(page) });
  }

  getMovieDetails(movieId: number): Observable<MovieDetails> {
    const cached = this.detailsCache.get(movieId);
    if (cached) return cached;

    const request$ = this.http.get<TmdbMovieDetailsResponse>(`${this.apiUrl}/movie/${movieId}`, {
      params: { append_to_response: 'credits,keywords' },
    }).pipe(
      map((movie) => this.toMovieDetails(movie)),
      catchError((error: unknown) => throwError(() => this.toServiceError(error))),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.detailsCache.set(movieId, request$);
    return request$;
  }

  private getMovies(path: string, params?: Record<string, string>): Observable<readonly Movie[]> {
    return this.getMoviePage(path, params).pipe(map((response) => response.results));
  }

  private getMoviePage(path: string, params?: Record<string, string>): Observable<MoviePage> {
    const cacheKey = `${path}?${Object.entries(params ?? {}).sort(([first], [second]) => first.localeCompare(second)).map(([key, value]) => `${key}=${value}`).join('&')}`;
    const cached = this.moviesCache.get(cacheKey);
    if (cached) return cached;

    const request$ = this.http.get<TmdbMoviePageResponse>(`${this.apiUrl}${path}`, { params }).pipe(
      map((response): MoviePage => ({
        results: response.results.map((movie) => this.toMovie(movie)),
        page: response.page,
        totalPages: Math.min(response.total_pages, 500),
        totalResults: response.total_results,
      })),
      catchError((error: unknown) => throwError(() => this.toServiceError(error))),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.moviesCache.set(cacheKey, request$);
    return request$;
  }

  private toMovie(movie: TmdbMovieResult): Movie {
    const year = movie.release_date ? Number(movie.release_date.slice(0, 4)) : NaN;
    return {
      id: movie.id,
      title: movie.title,
      overview: movie.overview,
      posterUrl: movie.poster_path ? `${this.imageUrl}${movie.poster_path}` : null,
      releaseYear: Number.isNaN(year) ? null : year,
      voteAverage: movie.vote_average,
      ...(movie.vote_count === undefined ? {} : { voteCount: movie.vote_count }),
      ...(movie.popularity === undefined ? {} : { popularity: movie.popularity }),
    };
  }

  private toMovieDetails(movie: TmdbMovieDetailsResponse): MovieDetails {
    const year = movie.release_date ? Number(movie.release_date.slice(0, 4)) : NaN;
    const director = movie.credits.crew.find((member) => member.job === 'Director')?.name ?? null;
    return {
      id: movie.id,
      title: movie.title,
      overview: movie.overview,
      posterUrl: this.imageUrlFor(movie.poster_path, 'w500'),
      releaseYear: Number.isNaN(year) ? null : year,
      voteAverage: movie.vote_average,
      originalTitle: movie.original_title !== movie.title ? movie.original_title : null,
      backdropUrl: this.imageUrlFor(movie.backdrop_path, 'w1280'),
      releaseDate: movie.release_date || null,
      runtimeMinutes: movie.runtime,
      genres: movie.genres.map((genre) => genre.name),
      director,
      cast: movie.credits.cast.slice().sort((first, second) => first.order - second.order).slice(0, 8).map((member): MovieCastMember => ({
        id: member.id, name: member.name, character: member.character,
        profileUrl: this.imageUrlFor(member.profile_path, 'w185'),
      })),
      productionCompanies: movie.production_companies.map((company) => company.name),
      keywords: movie.keywords?.keywords.map((keyword) => keyword.name) ?? [],
      ...(movie.vote_count === undefined ? {} : { voteCount: movie.vote_count }),
      ...(movie.popularity === undefined ? {} : { popularity: movie.popularity }),
    };
  }

  private imageUrlFor(path: string | null, size: 'w185' | 'w500' | 'w1280'): string | null {
    return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
  }

  private toServiceError(error: unknown): TmdbServiceError {
    if (error instanceof TmdbServiceError) return error;
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return new TmdbServiceError('network', 'TMDB could not be reached. Check your connection and try again.');
    }
    return new TmdbServiceError('api', 'TMDB could not load movies right now. Please try again.');
  }
}
