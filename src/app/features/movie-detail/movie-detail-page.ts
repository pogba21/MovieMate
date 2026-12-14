import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MovieDetails } from '../../data-access/tmdb/tmdb.models';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { WatchlistService } from '../../data-access/watchlist/watchlist.service';
import { RatingService } from '../../data-access/ratings/rating.service';

@Component({
  imports: [RouterLink],
  selector: 'app-movie-detail-page',
  styleUrl: './movie-detail-page.scss',
  template: `
    <section class="movie-detail-page" aria-labelledby="movie-detail-title">
      <a class="back-link" routerLink="/discover">← Back to Discover</a>

      @if (loading()) {
        <div class="detail-state" role="status" aria-live="polite"><p>Loading movie details…</p></div>
      } @else if (errorMessage()) {
        <div class="detail-state detail-state-error" role="alert">
          <h1 id="movie-detail-title">Movie unavailable</h1>
          <p>{{ errorMessage() }}</p>
        </div>
      } @else if (movie(); as details) {
        <article class="movie-details">
          @if (details.backdropUrl) {
            <div class="backdrop-frame"><img [src]="details.backdropUrl" alt="" class="backdrop-image" /></div>
          }

          <div class="details-hero">
            <div class="poster-frame">
              @if (details.posterUrl) {
                <img [src]="details.posterUrl" [alt]="details.title + ' poster'" class="poster-image" />
              } @else {
                <div class="poster-placeholder" aria-label="Poster unavailable">Poster unavailable</div>
              }
            </div>

            <div class="details-summary">
              <p class="eyebrow">Movie details</p>
              <h1 id="movie-detail-title">{{ details.title }}</h1>
              @if (details.originalTitle) { <p class="original-title">Original title: {{ details.originalTitle }}</p> }
              <dl class="movie-facts">
                <div><dt>Release</dt><dd>{{ details.releaseDate ?? 'Unavailable' }}@if (details.releaseYear) { ({{ details.releaseYear }}) }</dd></div>
                <div><dt>Runtime</dt><dd>{{ formattedRuntime(details.runtimeMinutes) }}</dd></div>
                <div><dt>TMDB rating</dt><dd>★ {{ details.voteAverage.toFixed(1) }}</dd></div>
              </dl>
              @if (details.genres.length) {
                <ul class="genre-list" aria-label="Genres">
                  @for (genre of details.genres; track genre) { <li>{{ genre }}</li> }
                </ul>
              }
              <button class="watchlist-button" type="button" [attr.aria-pressed]="isInWatchlist()" (click)="toggleWatchlist()">
                {{ isInWatchlist() ? 'Remove from Watchlist' : 'Add to Watchlist' }}
              </button>
              @if (watchlistFeedback()) {
                <p class="watchlist-feedback" role="status" aria-live="polite">{{ watchlistFeedback() }}</p>
              }
              <div class="rating-panel" aria-labelledby="rating-title">
                <h2 id="rating-title">Your rating</h2>
                <p class="rating-copy">Your opinion is separate from TMDB's community rating.</p>
                <label for="movie-rating">Rate this movie from 1 to 10</label>
                <div class="rating-controls">
                  <select id="movie-rating" [value]="currentRating() ?? ''" (change)="saveRating($event)">
                    <option value="">Choose a rating</option>
                    @for (rating of ratingOptions; track rating) { <option [value]="rating">{{ rating }} / 10</option> }
                  </select>
                  @if (currentRating() !== null) {
                    <button class="remove-rating-button" type="button" (click)="removeRating()">Remove rating</button>
                  }
                </div>
                @if (ratingFeedback()) { <p class="rating-feedback" role="status" aria-live="polite">{{ ratingFeedback() }}</p> }
              </div>
            </div>
          </div>

          <div class="details-body">
            <section class="overview-section" aria-labelledby="overview-title">
              <h2 id="overview-title">Synopsis</h2>
              <p>{{ details.overview || 'No synopsis is available for this movie.' }}</p>
            </section>

            <div class="credits-grid">
              @if (details.director) {
                <section aria-labelledby="director-title"><h2 id="director-title">Director</h2><p>{{ details.director }}</p></section>
              }
              @if (details.cast.length) {
                <section class="cast-section" aria-labelledby="cast-title">
                  <h2 id="cast-title">Cast</h2>
                  <div class="cast-grid">
                    @for (actor of details.cast; track actor.id) {
                      <div class="cast-card">
                        @if (actor.profileUrl) { <img [src]="actor.profileUrl" [alt]="actor.name" loading="lazy" /> }
                        @else { <div class="cast-placeholder" aria-hidden="true">No photo</div> }
                        <div><h3>{{ actor.name }}</h3><p>{{ actor.character || 'Cast member' }}</p></div>
                      </div>
                    }
                  </div>
                </section>
              }
              @if (details.productionCompanies.length) {
                <section aria-labelledby="production-title">
                  <h2 id="production-title">Production</h2>
                  <ul class="company-list">@for (company of details.productionCompanies; track company) { <li>{{ company }}</li> }</ul>
                </section>
              }
            </div>
          </div>
        </article>
      }
    </section>
  `,
})
export class MovieDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly tmdb = inject(TmdbService);
  private readonly watchlist = inject(WatchlistService);
  private readonly ratingService = inject(RatingService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly movie = signal<MovieDetails | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly watchlistFeedback = signal<string | null>(null);
  protected readonly ratingFeedback = signal<string | null>(null);
  protected readonly ratingOptions = Array.from({ length: 10 }, (_, index) => index + 1);
  protected readonly currentRating = computed(() => {
    const currentMovie = this.movie();
    return currentMovie ? this.ratingService.ratingFor(currentMovie.id) : null;
  });

  constructor() {
    const rawId = this.route.snapshot.paramMap.get('id');
    const movieId = rawId ? Number(rawId) : NaN;

    if (!rawId || !Number.isInteger(movieId) || movieId <= 0) {
      this.loading.set(false);
      this.errorMessage.set('The movie ID is not valid. Please return to Discover and choose a movie.');
      return;
    }

    this.tmdb.getMovieDetails(movieId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (details) => { this.movie.set(details); this.loading.set(false); },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('We could not load this movie. It may no longer be available, or TMDB may be temporarily unavailable.');
      },
    });
  }

  protected formattedRuntime(runtimeMinutes: number | null): string {
    if (!runtimeMinutes) return 'Unavailable';
    const hours = Math.floor(runtimeMinutes / 60);
    const minutes = runtimeMinutes % 60;
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
  }

  protected isInWatchlist(): boolean {
    const currentMovie = this.movie();
    return currentMovie ? this.watchlist.contains(currentMovie.id) : false;
  }

  protected toggleWatchlist(): void {
    const currentMovie = this.movie();
    if (!currentMovie) {
      return;
    }

    if (this.isInWatchlist()) {
      this.watchlist.removeMovie(currentMovie.id);
      this.watchlistFeedback.set('Removed from your watchlist.');
      return;
    }

    const added = this.watchlist.addMovie(WatchlistService.fromMovieDetails(currentMovie));
    this.watchlistFeedback.set(added ? 'Added to your watchlist.' : 'This movie is already in your watchlist.');
  }

  protected saveRating(event: Event): void {
    const currentMovie = this.movie();
    const rating = Number((event.target as HTMLSelectElement).value);
    if (!currentMovie || !Number.isInteger(rating) || rating < 1 || rating > 10) return;

    this.ratingService.setRating(currentMovie, rating);
    this.ratingFeedback.set(`Your rating of ${rating}/10 was saved.`);
  }

  protected removeRating(): void {
    const currentMovie = this.movie();
    if (currentMovie && this.ratingService.removeRating(currentMovie.id)) {
      this.ratingFeedback.set('Your rating was removed.');
    }
  }
}
