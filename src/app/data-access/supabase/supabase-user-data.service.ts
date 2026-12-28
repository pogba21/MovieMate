import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { SupabaseAuthService } from './supabase-auth.service';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase.config';

interface WatchlistRow {
  readonly movie_id: number;
  readonly title: string;
  readonly poster_path: string | null;
  readonly release_date: string | null;
  readonly tmdb_rating: number;
}

interface WatchedRow {
  readonly movie_id: number;
  readonly title: string;
  readonly poster_path: string | null;
  readonly release_year: number | null;
  readonly tmdb_rating: number;
}

interface RatingRow {
  readonly movie_id: number;
  readonly title: string;
  readonly rating: number;
  readonly genres: readonly string[];
  readonly keywords: readonly string[];
  readonly directors: readonly string[];
  readonly actors: readonly string[];
  readonly release_year: number | null;
  readonly tmdb_average: number;
}

@Injectable({ providedIn: 'root' })
export class SupabaseUserDataService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(SupabaseAuthService);

  /** Uploads the current browser's MovieMate data to the signed-in user's cloud account. */
  uploadLocalData(): Observable<void> {
    const session = this.auth.session();
    if (!session) throw new Error('Sign in before syncing MovieMate data.');

    const watchlist = this.readArray<Record<string, unknown>>('moviemate.watchlist.v1')
      .filter((item) => this.isPositiveId(item['id']) && typeof item['title'] === 'string')
      .map((item): WatchlistRow => ({
        movie_id: item['id'] as number,
        title: (item['title'] as string).trim(),
        poster_path: typeof item['posterPath'] === 'string' ? item['posterPath'] : null,
        release_date: typeof item['releaseDate'] === 'string' ? item['releaseDate'] : null,
        tmdb_rating: this.numberInRange(item['rating'], 0, 10),
      }));

    const watched = this.readArray<Record<string, unknown>>('moviemate.watched-history.v1')
      .filter((item) => this.isPositiveId(item['id']) && typeof item['title'] === 'string')
      .map((item): WatchedRow => ({
        movie_id: item['id'] as number,
        title: (item['title'] as string).trim(),
        poster_path: typeof item['posterPath'] === 'string' ? item['posterPath'] : null,
        release_year: Number.isInteger(item['releaseYear']) ? item['releaseYear'] as number : null,
        tmdb_rating: this.numberInRange(item['rating'], 0, 10),
      }));

    const ratings = this.readArray<Record<string, unknown>>('moviemate.ratings.v1')
      .filter((item) => this.isPositiveId(item['movieId']) && typeof item['title'] === 'string')
      .filter((item) => Number.isInteger(item['rating']) && (item['rating'] as number) >= 1 && (item['rating'] as number) <= 10)
      .map((item): RatingRow => ({
        movie_id: item['movieId'] as number,
        title: (item['title'] as string).trim(),
        rating: item['rating'] as number,
        genres: this.stringArray(item['genres']),
        keywords: this.stringArray(item['keywords']),
        directors: this.stringArray(item['directors']),
        actors: this.stringArray(item['actors']),
        release_year: Number.isInteger(item['releaseYear']) ? item['releaseYear'] as number : null,
        tmdb_average: this.numberInRange(item['tmdbAverage'], 0, 10),
      }));

    const headers = this.headers(session.access_token);
    const requests = [
      this.upsert('watchlist_movies', watchlist, headers),
      this.upsert('watched_movies', watched, headers),
      this.upsert('movie_ratings', ratings, headers),
    ];
    return forkJoin(requests).pipe(map(() => undefined));
  }

  /** Downloads cloud data and merges it with local data without discarding local-only records. */
  downloadAndMergeCloudData(): Observable<void> {
    const session = this.auth.session();
    if (!session) throw new Error('Sign in before syncing MovieMate data.');
    const headers = this.headers(session.access_token);
    return forkJoin({
      watchlist: this.http.get<readonly WatchlistRow[]>(this.endpoint('watchlist_movies'), { headers }),
      watched: this.http.get<readonly WatchedRow[]>(this.endpoint('watched_movies'), { headers }),
      ratings: this.http.get<readonly RatingRow[]>(this.endpoint('movie_ratings'), { headers }),
    }).pipe(map((cloud) => {
      this.merge('moviemate.watchlist.v1', cloud.watchlist.map((row) => ({
        id: row.movie_id, title: row.title, posterPath: row.poster_path,
        releaseDate: row.release_date, rating: Number(row.tmdb_rating),
      })), 'id');
      this.merge('moviemate.watched-history.v1', cloud.watched.map((row) => ({
        id: row.movie_id, title: row.title, posterPath: row.poster_path,
        releaseYear: row.release_year, rating: Number(row.tmdb_rating),
      })), 'id');
      this.merge('moviemate.ratings.v1', cloud.ratings.map((row) => ({
        movieId: row.movie_id, title: row.title, rating: row.rating,
        genres: row.genres, keywords: row.keywords, directors: row.directors,
        actors: row.actors, releaseYear: row.release_year, tmdbAverage: Number(row.tmdb_average),
      })), 'movieId');
    }));
  }

  private upsert(table: string, rows: readonly object[], headers: HttpHeaders): Observable<unknown> {
    if (!rows.length) return of(null);
    const userId = this.auth.session()?.user.id;
    if (!userId) throw new Error('Sign in before syncing MovieMate data.');
    const payload = rows.map((row) => ({ ...row, user_id: userId }));
    return this.http.post(this.endpoint(table), payload, {
      headers: headers.set('Prefer', 'resolution=merge-duplicates,return=minimal'),
      params: { on_conflict: 'user_id,movie_id' },
    });
  }

  private endpoint(table: string): string {
    return `${SUPABASE_URL}/rest/v1/${table}`;
  }

  private headers(token: string): HttpHeaders {
    return new HttpHeaders({
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    });
  }

  private readArray<T>(key: string): T[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(value) ? value as T[] : [];
    } catch {
      return [];
    }
  }

  private merge<T extends Record<string, unknown>>(key: string, cloudRows: readonly T[], idKey: string): void {
    const localRows = this.readArray<T>(key);
    const merged = new Map<unknown, T>();
    for (const row of localRows) merged.set(row[idKey], row);
    for (const row of cloudRows) if (!merged.has(row[idKey])) merged.set(row[idKey], row);
    try {
      localStorage.setItem(key, JSON.stringify([...merged.values()]));
    } catch {
      // Existing in-memory services continue to operate if storage is unavailable.
    }
  }

  private isPositiveId(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }

  private numberInRange(value: unknown, min: number, max: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0;
  }

  private stringArray(value: unknown): readonly string[] {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  }
}
