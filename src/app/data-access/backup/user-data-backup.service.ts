import { Injectable, inject } from '@angular/core';
import { MovieRating } from '../ratings/rating.models';
import { RatingService } from '../ratings/rating.service';
import { WatchedMovie } from '../watched-history/watched-history.models';
import { WatchedHistoryService } from '../watched-history/watched-history.service';
import { WatchlistMovie } from '../watchlist/watchlist.models';
import { WatchlistService } from '../watchlist/watchlist.service';

interface MovieMateBackup {
  readonly format: 'moviemate-backup';
  readonly version: 1;
  readonly exportedAt: string;
  readonly watchlist: readonly WatchlistMovie[];
  readonly watchedHistory: readonly WatchedMovie[];
  readonly ratings: readonly MovieRating[];
}

export type BackupImportResult =
  | {
      readonly success: true;
      readonly imported: {
        readonly watchlist: number;
        readonly watchedHistory: number;
        readonly ratings: number;
      };
    }
  | { readonly success: false; readonly message: string };

@Injectable({ providedIn: 'root' })
export class UserDataBackupService {
  private readonly watchlist = inject(WatchlistService);
  private readonly watchedHistory = inject(WatchedHistoryService);
  private readonly ratings = inject(RatingService);

  exportJson(): string {
    const backup: MovieMateBackup = {
      format: 'moviemate-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      watchlist: this.watchlist.movies(),
      watchedHistory: this.watchedHistory.movies(),
      ratings: this.ratings.ratings(),
    };
    return JSON.stringify(backup, null, 2);
  }

  importJson(json: string): BackupImportResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json) as unknown;
    } catch {
      return { success: false, message: 'The selected file is not valid JSON.' };
    }

    // Keep compatibility with older watchlist-only JSON exports.
    if (Array.isArray(parsed) && this.watchlist.isValidImportMovies(parsed)) {
      return {
        success: true,
        imported: {
          watchlist: this.watchlist.importMovies(parsed),
          watchedHistory: 0,
          ratings: 0,
        },
      };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { success: false, message: 'This is not a valid MovieMate backup file.' };
    }

    const backup = parsed as Record<string, unknown>;
    const watchlist = backup['watchlist'];
    const watchedHistory = backup['watchedHistory'];
    const ratings = backup['ratings'];

    if (backup['format'] !== 'moviemate-backup' || backup['version'] !== 1
      || typeof backup['exportedAt'] !== 'string'
      || !this.watchlist.isValidImportMovies(watchlist)
      || !this.watchedHistory.isValidImportMovies(watchedHistory)
      || !this.ratings.isValidImportRatings(ratings)) {
      return {
        success: false,
        message: 'The file is not a supported MovieMate backup or contains invalid data. Nothing was imported.',
      };
    }

    return {
      success: true,
      imported: {
        watchlist: this.watchlist.importMovies(watchlist),
        watchedHistory: this.watchedHistory.importMovies(watchedHistory),
        ratings: this.ratings.importRatings(ratings),
      },
    };
  }
}
