import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-not-found-page',
  styleUrl: '../../shared/page-placeholder.scss',
  template: `<section class="page" aria-labelledby="not-found-title"><p class="eyebrow">404</p><h1 id="not-found-title">This scene is missing.</h1><p>The page you requested does not exist. Let’s get you back to the movie shelf.</p><a class="route-link" routerLink="/discover">Return to discover</a></section>`,
})
export class NotFoundPage {}
