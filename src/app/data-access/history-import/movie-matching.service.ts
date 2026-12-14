import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { Movie } from '../tmdb/tmdb.models';
import { TmdbService } from '../tmdb/tmdb.service';
import { ImportedMovieRecord } from './csv.models';

export type MovieMatchStatus = 'exact' | 'probable' | 'ambiguous' | 'unmatched' | 'error';

export interface MovieMatchCandidate {
  readonly movie: Movie;
  readonly yearDifference: number | null;
  readonly score: number;
}

export interface MovieMatchResult {
  readonly record: ImportedMovieRecord;
  readonly status: MovieMatchStatus;
  readonly candidates: readonly MovieMatchCandidate[];
  readonly selectedMovieId: number | null;
  readonly confirmed: boolean;
  readonly errorMessage?: string;
}

@Injectable({ providedIn: 'root' })
export class MovieMatchingService {
  private readonly tmdb = inject(TmdbService);

  matchRecord(record: ImportedMovieRecord): Observable<MovieMatchResult> {
    return this.tmdb.searchMovies(record.title).pipe(
      map((movies) => this.toMatchResult(record, movies)),
      catchError((error: unknown): Observable<MovieMatchResult> => of({
        record,
        status: 'error' as const,
        candidates: [],
        selectedMovieId: null,
        confirmed: false,
        errorMessage: error instanceof Error ? error.message : 'TMDB could not search for this movie.',
      })),
    );
  }

  private toMatchResult(record: ImportedMovieRecord, movies: readonly Movie[]): MovieMatchResult {
    const candidates = movies
      .map((movie) => this.scoreCandidate(record, movie))
      .filter((candidate) => candidate.score > 0)
      .sort((first, second) => second.score - first.score)
      .slice(0, 5);

    if (!candidates.length) {
      return { record, status: 'unmatched', candidates, selectedMovieId: null, confirmed: false };
    }

    const top = candidates[0];
    const next = candidates[1];
    const isCloseAlternative = next && top.score - next.score < 0.15;
    const exact = this.normalize(record.title) === this.normalize(top.movie.title)
      && (record.releaseYear === null || record.releaseYear === top.movie.releaseYear);
    const status: MovieMatchStatus = isCloseAlternative ? 'ambiguous' : exact ? 'exact' : 'probable';

    return {
      record,
      status,
      candidates,
      selectedMovieId: status === 'ambiguous' ? null : top.movie.id,
      confirmed: false,
    };
  }

  private scoreCandidate(record: ImportedMovieRecord, movie: Movie): MovieMatchCandidate {
    const sourceTitle = this.normalize(record.title);
    const candidateTitle = this.normalize(movie.title);
    const titleScore = sourceTitle === candidateTitle ? 1 : candidateTitle.includes(sourceTitle) || sourceTitle.includes(candidateTitle) ? 0.7 : 0;
    const yearDifference = record.releaseYear !== null && movie.releaseYear !== null
      ? Math.abs(record.releaseYear - movie.releaseYear)
      : null;
    const yearScore = yearDifference === null ? 0 : yearDifference === 0 ? 0.25 : yearDifference <= 1 ? 0.12 : -0.35;

    return { movie, yearDifference, score: titleScore + yearScore };
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }
}
