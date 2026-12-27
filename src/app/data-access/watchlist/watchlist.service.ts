import { Injectable, signal } from '@angular/core';
import { MovieDetails } from '../tmdb/tmdb.models';
import { WatchlistImportResult, WatchlistMovie } from './watchlist.models';

@Injectable({ providedIn: 'root' })
export class WatchlistService {
  private readonly storageKey = 'moviemate.watchlist.v1';
  readonly movies = signal<readonly WatchlistMovie[]>(this.readStorage());

  addMovie(movie: WatchlistMovie): boolean {
    const normalizedMovie = this.normalizeMovie(movie);
    if (!this.isValidMovie(normalizedMovie) || this.contains(normalizedMovie.id)) {
      return false;
    }

    this.movies.update((movies) => {
      const updatedMovies = [...movies, normalizedMovie];
      this.writeStorage(updatedMovies);
      return updatedMovies;
    });
    return true;
  }

  removeMovie(movieId: number): boolean {
    if (!this.isValidId(movieId) || !this.contains(movieId)) {
      return false;
    }

    this.movies.update((movies) => {
      const updatedMovies = movies.filter((movie) => movie.id !== movieId);
      this.writeStorage(updatedMovies);
      return updatedMovies;
    });
    return true;
  }

  contains(movieId: number): boolean {
    return this.isValidId(movieId) && this.movies().some((movie) => movie.id === movieId);
  }

  exportJson(): string {
    return JSON.stringify(this.movies(), null, 2);
  }

  isValidImportMovies(value: unknown): value is readonly WatchlistMovie[] {
    return Array.isArray(value) && value.every((movie) => this.isValidMovie(movie));
  }

  importMovies(movies: readonly WatchlistMovie[]): number {
    if (!this.isValidImportMovies(movies)) return -1;
    const existingIds = new Set(this.movies().map((movie) => movie.id));
    const additions = this.uniqueMovies(movies.map((movie) => this.normalizeMovie(movie)))
      .filter((movie) => !existingIds.has(movie.id));
    if (!additions.length) return 0;
    const updated = [...this.movies(), ...additions];
    this.writeStorage(updated);
    this.movies.set(updated);
    return additions.length;
  }

  importJson(json: string): WatchlistImportResult {
    let parsed: unknown;

    try {
      parsed = JSON.parse(json) as unknown;
    } catch {
      return { importedCount: 0, message: 'The selected file is not valid JSON.' };
    }

    if (!Array.isArray(parsed) || !parsed.every((movie) => this.isValidMovie(movie))) {
      return { importedCount: 0, message: 'The selected file does not contain valid MovieMate watchlist data.' };
    }

    const importedMovies = this.uniqueMovies(parsed.map((movie) => this.normalizeMovie(movie)));
    const existingIds = new Set(this.movies().map((movie) => movie.id));
    const newMovies = importedMovies.filter((movie) => !existingIds.has(movie.id));
    const updatedMovies = [...this.movies(), ...newMovies];
    this.writeStorage(updatedMovies);
    this.movies.set(updatedMovies);

    return { importedCount: newMovies.length, totalCount: updatedMovies.length };
  }

  static fromMovieDetails(movie: MovieDetails): WatchlistMovie {
    return {
      id: movie.id,
      title: movie.title,
      posterPath: WatchlistService.posterPathFromUrl(movie.posterUrl),
      releaseDate: movie.releaseDate,
      rating: movie.voteAverage,
    };
  }

  private readStorage(): readonly WatchlistMovie[] {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (!stored) {
        return [];
      }

      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed) && parsed.every((movie) => this.isValidMovie(movie))
        ? this.uniqueMovies(parsed.map((movie) => this.normalizeMovie(movie)))
        : [];
    } catch {
      return [];
    }
  }

  private writeStorage(movies: readonly WatchlistMovie[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(movies));
    } catch {
      // The signal remains usable if storage is unavailable or full.
    }
  }

  private uniqueMovies(movies: readonly WatchlistMovie[]): WatchlistMovie[] {
    const seenIds = new Set<number>();
    return movies.filter((movie) => {
      if (seenIds.has(movie.id)) {
        return false;
      }
      seenIds.add(movie.id);
      return true;
    });
  }

  private normalizeMovie(movie: WatchlistMovie): WatchlistMovie {
    return {
      id: movie.id,
      title: movie.title.trim(),
      posterPath: movie.posterPath,
      releaseDate: movie.releaseDate,
      rating: movie.rating,
    };
  }

  private isValidMovie(value: unknown): value is WatchlistMovie {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const movie = value as Record<string, unknown>;
    return this.isValidId(movie['id'])
      && typeof movie['title'] === 'string'
      && movie['title'].trim().length > 0
      && (typeof movie['posterPath'] === 'string' || movie['posterPath'] === null)
      && (typeof movie['releaseDate'] === 'string' || movie['releaseDate'] === null)
      && typeof movie['rating'] === 'number'
      && Number.isFinite(movie['rating'])
      && movie['rating'] >= 0
      && movie['rating'] <= 10;
  }

  private isValidId(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }

  private static posterPathFromUrl(posterUrl: string | null): string | null {
    if (!posterUrl) {
      return null;
    }

    const marker = '/t/p/';
    const markerIndex = posterUrl.indexOf(marker);
    if (markerIndex === -1) {
      return null;
    }

    const pathWithSize = posterUrl.slice(markerIndex + marker.length);
    return pathWithSize.replace(/^w\d+\//, '/');
  }
}
