import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, startWith, switchMap, tap } from 'rxjs';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card';
import { TmdbService, TmdbServiceError } from '../../data-access/tmdb/tmdb.service';
import { Movie } from '../../data-access/tmdb/tmdb.models';

@Component({
  imports: [MovieCardComponent, ReactiveFormsModule],
  selector: 'app-discover-page',
  styleUrl: './discover-page.scss',
  template: `
    <section class="discover-page" aria-labelledby="discover-title">
      <div class="discover-intro">
        <p class="eyebrow">Movie discovery</p>
        <h1 id="discover-title">Find your next favourite film.</h1>
        <p class="intro-copy">Explore what is popular now, or search the catalogue for something specific.</p>
      </div>

      <form class="search-form" role="search" (submit)="$event.preventDefault()">
        <label for="movie-search">Search movies</label>
        <div class="search-control">
          <input id="movie-search" type="search" [formControl]="searchControl" placeholder="Search by title" autocomplete="off" />
          @if (searchControl.value) {
            <button type="button" class="clear-search" (click)="clearSearch()" aria-label="Clear movie search">×</button>
          }
        </div>
      </form>

      @if (missingConfiguration()) {
        <div class="message-panel" role="status">
          <h2>TMDB setup required</h2>
          <p>{{ errorMessage() }}</p>
        </div>
      } @else if (errorMessage()) {
        <div class="message-panel message-panel-error" role="alert">
          <h2>We could not load movies</h2>
          <p>{{ errorMessage() }}</p>
          <button type="button" class="retry-button" (click)="retry()">Try again</button>
        </div>
      } @else if (loading()) {
        <div class="message-panel" role="status" aria-live="polite"><p>Loading movies…</p></div>
      } @else if (!movies().length) {
        <div class="message-panel" role="status"><h2>No movies found</h2><p>Try a different title or search term.</p></div>
      } @else {
        <div class="results-heading">
          <h2>{{ searchControl.value ? 'Search results' : 'Popular now' }}</h2>
          <span>{{ movies().length }} movies</span>
        </div>
        <div class="movie-grid" aria-live="polite">
          @for (movie of movies(); track movie.id) {
            <app-movie-card [movie]="movie" />
          }
        </div>
      }

      <p class="tmdb-attribution">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  `,
})
export class DiscoverPage {
  private readonly tmdb = inject(TmdbService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchRequest = signal(0);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly movies = signal<readonly Movie[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly missingConfiguration = signal(false);

  constructor() {
    this.searchControl.valueChanges
      .pipe(
        startWith(''),
        debounceTime(350),
        distinctUntilChanged(),
        tap(() => {
          this.loading.set(true);
          this.errorMessage.set(null);
          this.missingConfiguration.set(false);
        }),
        switchMap((query) => query.trim() ? this.tmdb.searchMovies(query) : this.tmdb.getPopularMovies()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (movies) => {
          this.movies.set(movies);
          this.loading.set(false);
        },
        error: (error: unknown) => this.handleError(error),
      });
  }

  protected clearSearch(): void {
    this.searchControl.setValue('');
  }

  protected retry(): void {
    this.searchRequest.update((value) => value + 1);
    this.searchControl.updateValueAndValidity({ emitEvent: true });
  }

  private handleError(error: unknown): void {
    const serviceError = error instanceof TmdbServiceError
      ? error
      : new TmdbServiceError('api', 'TMDB could not load movies right now. Please try again.');

    this.movies.set([]);
    this.loading.set(false);
    this.missingConfiguration.set(serviceError.kind === 'configuration');
    this.errorMessage.set(serviceError.message);
  }
}
