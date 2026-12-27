import { Injectable, signal } from '@angular/core';
import { Movie } from '../tmdb/tmdb.models';
import { WatchedMovie } from './watched-history.models';

@Injectable({ providedIn: 'root' })
export class WatchedHistoryService {
  private readonly storageKey = 'moviemate.watched-history.v1';
  readonly movies = signal<readonly WatchedMovie[]>(this.readStorage());

  addMovie(movie: WatchedMovie): boolean {
    if (!this.isValidMovie(movie) || this.contains(movie.id)) {
      return false;
    }
    this.movies.update((movies) => {
      const updated = [...movies, movie];
      this.writeStorage(updated);
      return updated;
    });
    return true;
  }

  removeMovie(movieId: number): boolean {
    if (!this.isValidId(movieId) || !this.contains(movieId)) {
      return false;
    }
    this.movies.update((movies) => {
      const updated = movies.filter((movie) => movie.id !== movieId);
      this.writeStorage(updated);
      return updated;
    });
    return true;
  }

  contains(movieId: number): boolean {
    return this.isValidId(movieId) && this.movies().some((movie) => movie.id === movieId);
  }

  isValidImportMovies(value: unknown): value is readonly WatchedMovie[] {
    return Array.isArray(value) && value.every((movie) => this.isValidMovie(movie));
  }

  importMovies(movies: readonly WatchedMovie[]): number {
    if (!this.isValidImportMovies(movies)) return -1;
    const existingIds = new Set(this.movies().map((movie) => movie.id));
    const additions = this.unique(movies).filter((movie) => !existingIds.has(movie.id));
    if (!additions.length) return 0;
    const updated = [...this.movies(), ...additions];
    this.writeStorage(updated);
    this.movies.set(updated);
    return additions.length;
  }

  static fromMovie(movie: Movie): WatchedMovie {
    return {
      id: movie.id,
      title: movie.title,
      posterPath: WatchedHistoryService.posterPathFromUrl(movie.posterUrl),
      releaseYear: movie.releaseYear,
      rating: movie.voteAverage,
    };
  }

  private readStorage(): readonly WatchedMovie[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null');
      return Array.isArray(parsed) && parsed.every((movie) => this.isValidMovie(movie)) ? this.unique(parsed) : [];
    } catch {
      return [];
    }
  }

  private writeStorage(movies: readonly WatchedMovie[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(movies));
    } catch {
      // The in-memory signal remains usable if storage is unavailable.
    }
  }

  private unique(movies: readonly WatchedMovie[]): WatchedMovie[] {
    const ids = new Set<number>();
    return movies.filter((movie) => {
      if (ids.has(movie.id)) return false;
      ids.add(movie.id);
      return true;
    });
  }

  private isValidMovie(value: unknown): value is WatchedMovie {
    if (!value || typeof value !== 'object') return false;
    const movie = value as Record<string, unknown>;
    return this.isValidId(movie['id']) && typeof movie['title'] === 'string' && movie['title'].trim().length > 0
      && (typeof movie['posterPath'] === 'string' || movie['posterPath'] === null)
      && (movie['releaseYear'] === null || (typeof movie['releaseYear'] === 'number' && Number.isInteger(movie['releaseYear'])))
      && typeof movie['rating'] === 'number' && Number.isFinite(movie['rating']) && movie['rating'] >= 0 && movie['rating'] <= 10;
  }

  private isValidId(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }

  private static posterPathFromUrl(posterUrl: string | null): string | null {
    if (!posterUrl) return null;
    const marker = '/t/p/';
    const markerIndex = posterUrl.indexOf(marker);
    return markerIndex === -1 ? null : posterUrl.slice(markerIndex + marker.length).replace(/^w\d+\//, '/');
  }
}
