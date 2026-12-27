import { Injectable, signal } from '@angular/core';
import { MovieDetails } from '../tmdb/tmdb.models';
import { MovieRating, RatingMetadata, metadataFromMovieDetails } from './rating.models';

@Injectable({ providedIn: 'root' })
export class RatingService {
  private readonly storageKey = 'moviemate.ratings.v1';
  readonly ratings = signal<readonly MovieRating[]>(this.readStorage());

  setRating(movie: MovieDetails, rating: number): boolean {
    if (!this.isValidId(movie.id) || !this.isValidRating(rating)) {
      return false;
    }

    const metadata = metadataFromMovieDetails(movie);
    this.ratings.update((ratings) => {
      const updated = ratings.some((item) => item.movieId === movie.id)
        ? ratings.map((item) => item.movieId === movie.id ? this.createRating(movie.id, movie.title, rating, metadata) : item)
        : [...ratings, this.createRating(movie.id, movie.title, rating, metadata)];
      this.writeStorage(updated);
      return updated;
    });
    return true;
  }

  removeRating(movieId: number): boolean {
    if (!this.isValidId(movieId) || !this.ratings().some((rating) => rating.movieId === movieId)) {
      return false;
    }

    this.ratings.update((ratings) => {
      const updated = ratings.filter((rating) => rating.movieId !== movieId);
      this.writeStorage(updated);
      return updated;
    });
    return true;
  }

  ratingFor(movieId: number): number | null {
    return this.ratings().find((rating) => rating.movieId === movieId)?.rating ?? null;
  }

  isValidImportRatings(value: unknown): value is readonly MovieRating[] {
    return Array.isArray(value) && value.every((rating) => this.isValidRatingRecord(rating));
  }

  importRatings(ratings: readonly MovieRating[]): number {
    if (!this.isValidImportRatings(ratings)) return -1;
    const existingIds = new Set(this.ratings().map((rating) => rating.movieId));
    const additions = this.unique(ratings).filter((rating) => !existingIds.has(rating.movieId));
    if (!additions.length) return 0;
    const updated = [...this.ratings(), ...additions];
    this.writeStorage(updated);
    this.ratings.set(updated);
    return additions.length;
  }

  updateMetadata(movieId: number, metadata: RatingMetadata): boolean {
    if (!this.isValidId(movieId) || !this.isValidMetadata(metadata)) {
      return false;
    }

    this.ratings.update((ratings) => {
      const updated = ratings.map((rating) => rating.movieId === movieId ? { ...rating, ...metadata } : rating);
      this.writeStorage(updated);
      return updated;
    });
    return true;
  }

  private createRating(movieId: number, title: string, rating: number, metadata: RatingMetadata): MovieRating {
    return { movieId, title: title.trim(), rating, ...metadata };
  }

  private readStorage(): readonly MovieRating[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null');
      return Array.isArray(parsed) && parsed.every((item) => this.isValidRatingRecord(item)) ? this.unique(parsed) : [];
    } catch {
      return [];
    }
  }

  private writeStorage(ratings: readonly MovieRating[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(ratings));
    } catch {
      // Keep the reactive state usable when browser storage is unavailable.
    }
  }

  private unique(ratings: readonly MovieRating[]): MovieRating[] {
    const ids = new Set<number>();
    return ratings.filter((rating) => {
      if (ids.has(rating.movieId)) return false;
      ids.add(rating.movieId);
      return true;
    });
  }

  private isValidRatingRecord(value: unknown): value is MovieRating {
    if (!value || typeof value !== 'object') return false;
    const item = value as Record<string, unknown>;
    return this.isValidId(item['movieId'])
      && typeof item['title'] === 'string' && item['title'].trim().length > 0
      && this.isValidRating(item['rating'])
      && this.isStringArray(item['genres'])
      && this.isStringArray(item['keywords'])
      && this.isStringArray(item['directors'])
      && this.isStringArray(item['actors'])
      && (item['releaseYear'] === null || (typeof item['releaseYear'] === 'number' && Number.isInteger(item['releaseYear'])))
      && typeof item['tmdbAverage'] === 'number' && Number.isFinite(item['tmdbAverage']) && item['tmdbAverage'] >= 0 && item['tmdbAverage'] <= 10;
  }

  private isValidMetadata(metadata: RatingMetadata): boolean {
    return this.isStringArray(metadata.genres) && this.isStringArray(metadata.keywords)
      && this.isStringArray(metadata.directors) && this.isStringArray(metadata.actors)
      && (metadata.releaseYear === null || Number.isInteger(metadata.releaseYear))
      && Number.isFinite(metadata.tmdbAverage) && metadata.tmdbAverage >= 0 && metadata.tmdbAverage <= 10;
  }

  private isStringArray(value: unknown): value is readonly string[] {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
  }

  private isValidId(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }

  private isValidRating(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10;
  }
}
