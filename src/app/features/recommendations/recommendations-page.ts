import { Component, inject } from '@angular/core';
import { PercentPipe } from '@angular/common';
import { PreferenceProfileService } from '../../data-access/preferences/preference-profile.service';
import { RecommendationService } from '../../data-access/recommendations/recommendation.service';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card';

@Component({
  imports: [MovieCardComponent, PercentPipe],
  selector: 'app-recommendations-page',
  styleUrl: './recommendations-page.scss',
  template: `
    <section class="profile-page" aria-labelledby="recommendations-title">
      <p class="eyebrow">Your taste profile</p>
      <h1 id="recommendations-title">Stories worth making time for.</h1>
      <p class="intro">Your ratings shape explainable recommendations through genres, keywords, directors, actors and release periods.</p>

      <section class="recommendations-section" aria-labelledby="recommendations-list-title">
        <div class="section-heading"><div><p class="eyebrow">MovieMate picks</p><h2 id="recommendations-list-title">{{ recommendationService.coldStart() ? 'Popular places to start' : 'Picked for your taste' }}</h2></div><button class="refresh-button" type="button" (click)="refresh()" [disabled]="recommendationService.loading()">{{ recommendationService.loading() ? 'Refreshing…' : 'Refresh' }}</button></div>
        @if (recommendationService.loading()) {
          <div class="recommendation-state" role="status" aria-live="polite"><p>Finding movies that fit your taste…</p></div>
        } @else if (recommendationService.errorMessage()) {
          <div class="recommendation-state error-state" role="alert"><h3>Recommendations are unavailable</h3><p>{{ recommendationService.errorMessage() }}</p><button class="refresh-button" type="button" (click)="refresh()">Try again</button></div>
        } @else if (!recommendationService.recommendations().length) {
          <div class="recommendation-state"><h3>No suitable movies found yet</h3><p>Try adding a few ratings or refresh later when TMDB has more candidate data.</p></div>
        } @else {
          @if (recommendationService.coldStart()) { <p class="cold-start-note">These are popular fallback suggestions, not yet personalized. Rate at least 3 movies to unlock taste-based ranking.</p> }
          <div class="recommendation-grid">
            @for (recommendation of recommendationService.recommendations(); track recommendation.movie.id) {
              <article class="recommendation-card">
                <app-movie-card [movie]="recommendation.movie" />
                <div class="recommendation-copy"><strong>{{ recommendation.personalized ? 'Why this fits' : 'Fallback suggestion' }}</strong><p>{{ recommendation.explanation }}</p><span class="relevance">Relevance {{ recommendation.score.toFixed(0) }}%</span></div>
              </article>
            }
          </div>
        }
      </section>

      <section class="profile-card" aria-labelledby="profile-title">
        <div class="profile-card-heading"><div><p class="eyebrow">Preference profile</p><h2 id="profile-title">What your ratings say</h2></div><strong>{{ profile().ratedMovieCount }} rated movie{{ profile().ratedMovieCount === 1 ? '' : 's' }}</strong></div>
        @if (!profile().isReliable) {
          <p class="reliability-message">Rate at least 3 movies for a more reliable profile. Current preferences are only an early signal.</p>
        } @else {
          <p class="reliability-message reliable">Your profile has enough ratings to begin identifying meaningful patterns.</p>
        }
        <div class="preference-columns">
          <section aria-labelledby="liked-genres-title"><h3 id="liked-genres-title">Genres you tend to like</h3>@if (profile().genres.positive.length) { <ul>@for (item of profile().genres.positive.slice(0, 5); track item.name) { <li><span>{{ item.name }}</span><span>{{ item.weight | percent:'1.0-0' }}</span></li> }</ul> } @else { <p class="muted">Not enough positive rating data yet.</p> }</section>
          <section aria-labelledby="disliked-genres-title"><h3 id="disliked-genres-title">Genres you tend to avoid</h3>@if (profile().genres.negative.length) { <ul>@for (item of profile().genres.negative.slice(0, 5); track item.name) { <li><span>{{ item.name }}</span><span>{{ item.weight | percent:'1.0-0' }}</span></li> }</ul> } @else { <p class="muted">No negative pattern identified yet.</p> }</section>
          <section aria-labelledby="people-title"><h3 id="people-title">People shaping your taste</h3>@if (profile().directors.positive.length || profile().actors.positive.length) { <ul>@for (item of profile().directors.positive.slice(0, 3); track 'director-' + item.name) { <li><span>{{ item.name }}</span><span>Director</span></li> } @for (item of profile().actors.positive.slice(0, 5); track 'actor-' + item.name) { <li><span>{{ item.name }}</span><span>Actor</span></li> }</ul> } @else { <p class="muted">People preferences will appear as you rate movies.</p> }</section>
        </div>
      </section>
    </section>
  `,
})
export class RecommendationsPage {
  protected readonly profile = inject(PreferenceProfileService).profile;
  protected readonly recommendationService = inject(RecommendationService);

  constructor() {
    this.recommendationService.refresh();
  }

  protected refresh(): void {
    this.recommendationService.refresh(true);
  }
}
