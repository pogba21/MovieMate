import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-movie-detail-page',
  styleUrl: '../../shared/page-placeholder.scss',
  template: `<section class="page" aria-labelledby="movie-detail-title"><p class="eyebrow">Movie details</p><h1 id="movie-detail-title">Movie {{ movieId }}</h1><p>This page is ready for movie metadata. External movie data will be integrated in a later task.</p><a class="route-link" routerLink="/discover">Back to discover</a></section>`,
})
export class MovieDetailPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly movieId = this.route.snapshot.paramMap.get('id') ?? 'unknown';
}
