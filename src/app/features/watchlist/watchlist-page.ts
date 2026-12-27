import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Movie } from '../../data-access/tmdb/tmdb.models';
import { WatchlistMovie } from '../../data-access/watchlist/watchlist.models';
import { WatchlistService } from '../../data-access/watchlist/watchlist.service';
import { UserDataBackupService } from '../../data-access/backup/user-data-backup.service';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card';

@Component({
  imports: [MovieCardComponent, RouterLink],
  selector: 'app-watchlist-page',
  styleUrl: './watchlist-page.scss',
  template: `
    <section class="watchlist-page" aria-labelledby="watchlist-title">
      <div class="watchlist-header">
        <div>
          <p class="eyebrow">Your collection</p>
          <h1 id="watchlist-title">Keep the good ones close.</h1>
          <p class="intro-copy">Save movies you want to remember and return to them whenever you are ready.</p>
        </div>
        <div class="watchlist-actions" aria-label="MovieMate backup file actions">
          <button class="secondary-button" type="button" (click)="exportBackup()" [disabled]="!watchlistMovies().length">Export all data</button>
          <label class="secondary-button file-button" for="watchlist-import">Import backup</label>
          <input id="watchlist-import" class="visually-hidden" type="file" accept="application/json,.json" (change)="importWatchlist($event)" />
        </div>
      </div>

      @if (feedback()) { <p class="feedback" role="status" aria-live="polite">{{ feedback() }}</p> }

      @if (!watchlistMovies().length) {
        <div class="empty-state">
          <h2>Your watchlist is empty</h2>
          <p>Browse Discover and save movies here when you find something worth watching.</p>
          <a class="discover-link" routerLink="/discover">Explore movies</a>
        </div>
      } @else {
        <div class="watchlist-grid">
          @for (movie of cardMovies(); track movie.id) {
            <div class="watchlist-item">
              <app-movie-card [movie]="movie" />
              <button class="remove-button" type="button" (click)="removeMovie(movie.id)" [attr.aria-label]="'Remove ' + movie.title + ' from watchlist'">Remove from watchlist</button>
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class WatchlistPage {
  private readonly watchlist = inject(WatchlistService);

  protected readonly watchlistMovies = this.watchlist.movies;
  protected readonly feedback = signal<string | null>(null);
  private readonly backup = inject(UserDataBackupService);
  protected readonly cardMovies = computed<readonly Movie[]>(() => this.watchlistMovies().map((movie) => this.toCardMovie(movie)));

  protected removeMovie(movieId: number): void {
    if (this.watchlist.removeMovie(movieId)) {
      this.feedback.set('Removed from your watchlist.');
    }
  }

  protected exportBackup(): void {
    const blob = new Blob([this.backup.exportJson()], { type: 'application/json' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'moviemate-backup.json';
    link.click();
    URL.revokeObjectURL(downloadUrl);
    this.feedback.set('All MovieMate data exported successfully.');
  }

  protected async importWatchlist(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    const result = this.backup.importJson(await file.text());
    this.feedback.set(result.success
      ? `Backup imported. Added ${result.imported.watchlist} watchlist movies, ${result.imported.watchedHistory} watched movies and ${result.imported.ratings} ratings. Existing records were kept.`
      : result.message);
    input.value = '';
  }

  private toCardMovie(movie: WatchlistMovie): Movie {
    const year = movie.releaseDate ? Number(movie.releaseDate.slice(0, 4)) : NaN;
    return {
      id: movie.id,
      title: movie.title,
      overview: '',
      posterUrl: movie.posterPath ? `https://image.tmdb.org/t/p/w500${movie.posterPath}` : null,
      releaseYear: Number.isNaN(year) ? null : year,
      voteAverage: movie.rating,
    };
  }
}
