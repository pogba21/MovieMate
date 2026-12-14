import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Movie } from '../../../data-access/tmdb/tmdb.models';

@Component({
  imports: [RouterLink],
  selector: 'app-movie-card',
  styleUrl: './movie-card.scss',
  template: `
    <a class="movie-card" [routerLink]="['/movie', movie().id]" [attr.aria-label]="'View details for ' + movie().title">
      <div class="poster-frame">
        @if (movie().posterUrl) {
          <img [src]="movie().posterUrl" [alt]="movie().title + ' poster'" loading="lazy" />
        } @else {
          <div class="poster-placeholder" aria-hidden="true">No poster</div>
        }
      </div>
      <div class="movie-card-copy">
        <h2>{{ movie().title }}</h2>
        <div class="movie-meta">
          <span>{{ movie().releaseYear ?? 'Year unavailable' }}</span>
          <span aria-hidden="true">·</span>
          <span aria-label="Rating">★ {{ movie().voteAverage.toFixed(1) }}</span>
        </div>
      </div>
    </a>
  `,
})
export class MovieCardComponent {
  readonly movie = input.required<Movie>();
}
