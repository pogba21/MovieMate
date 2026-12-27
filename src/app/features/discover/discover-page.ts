import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { MovieCategory, TmdbService, TmdbServiceError } from '../../data-access/tmdb/tmdb.service';
import { Movie } from '../../data-access/tmdb/tmdb.models';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card';

const MAX_TMDB_PAGES = 500; // TMDB caps discover/search pagination at 500 pages (20 results per page).
const CATEGORIES: readonly { id: MovieCategory; label: string }[] = [
  { id: 'popular', label: 'Popular' }, { id: 'top_rated', label: 'Top Rated' },
  { id: 'now_playing', label: 'Now Playing' }, { id: 'upcoming', label: 'Upcoming' },
];
const GENRES = [
  { id: 28, name: 'Action' }, { id: 12, name: 'Adventure' }, { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' }, { id: 80, name: 'Crime' }, { id: 18, name: 'Drama' },
  { id: 14, name: 'Fantasy' }, { id: 27, name: 'Horror' }, { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' }, { id: 878, name: 'Science Fiction' }, { id: 53, name: 'Thriller' },
];

@Component({
  imports: [MovieCardComponent, ReactiveFormsModule],
  selector: 'app-discover-page',
  styleUrl: './discover-page.scss',
  template: `
    <section class="discover-page" aria-labelledby="discover-title">
      <header class="discover-hero">
        <div class="hero-copy">
          <p class="eyebrow">Your next movie night starts here</p>
          <h1 id="discover-title">Discover something<br /><span>worth watching.</span></h1>
          <p class="intro-copy">Fresh picks, audience favourites and hidden gems — all in one place.</p>
        </div>
        <div class="hero-mark" aria-hidden="true"><span>MM</span><i>✦</i></div>
      </header>
      <form class="search-form" role="search" (submit)="$event.preventDefault()">
        <label for="movie-search">Find a movie</label>
        <div class="search-control">
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input id="movie-search" type="search" [formControl]="searchControl" placeholder="Search titles, films and favourites…" autocomplete="off" />
          @if (searchControl.value) { <button type="button" class="clear-search" (click)="clearSearch()" aria-label="Clear movie search">×</button> }
        </div>
      </form>
      @if (!searchControl.value.trim()) {
        <nav class="category-tabs" aria-label="Movie categories">
          @for (category of categories; track category.id) {
            <button type="button" class="category-tab" [class.active]="activeCategory() === category.id && !activeGenre()" [attr.aria-pressed]="activeCategory() === category.id && !activeGenre()" (click)="selectCategory(category.id)">{{ category.label }}</button>
          }
        </nav>
        <div class="genre-row" aria-label="Filter by genre">
          <span class="genre-label">Explore by genre</span>
          <div class="genre-chips">
            @for (genre of genres; track genre.id) {
              <button type="button" class="genre-chip" [class.selected]="activeGenre() === genre.id" [attr.aria-pressed]="activeGenre() === genre.id" (click)="selectGenre(genre.id)">{{ genre.name }}</button>
            }
            @if (activeGenre()) { <button type="button" class="clear-genre" (click)="selectGenre(null)">Clear</button> }
          </div>
        </div>
      }
      @if (missingConfiguration()) {
        <div class="message-panel" role="status"><h2>TMDB setup required</h2><p>{{ errorMessage() }}</p></div>
      } @else if (errorMessage()) {
        <div class="message-panel message-panel-error" role="alert"><h2>We could not load movies</h2><p>{{ errorMessage() }}</p><button type="button" class="retry-button" (click)="retry()">Try again</button></div>
      } @else if (loading()) {
        <div class="message-panel loading-panel" role="status" aria-live="polite"><span class="loader"></span><p>Finding great movies…</p></div>
      } @else if (!movies().length) {
        <div class="message-panel" role="status"><h2>No movies found</h2><p>Try another category, genre or search term.</p></div>
      } @else {
        <div class="results-heading">
          <div><p class="section-kicker">{{ searchControl.value ? 'Search' : activeGenreName() || 'Curated for movie lovers' }}</p><h2>{{ searchControl.value ? 'Search results' : activeGenreName() ? activeGenreName() + ' movies' : activeCategoryLabel() }}</h2></div>
          <span>Showing {{ movies().length }} of {{ availableResults() }} available titles</span>
        </div>
        <div class="movie-grid" aria-live="polite">
          @for (movie of movies(); track movie.id) { <app-movie-card [movie]="movie" /> }
        </div>
        <div class="load-more-area">
            @if (loadMoreError()) { <p class="load-more-error" role="alert">{{ loadMoreError() }}</p> }
            <button type="button" class="load-more-button" [disabled]="loadingMore() || page >= totalPages()" (click)="loadMore()">{{ loadingMore() ? 'Loading…' : page >= totalPages() ? 'End of results' : searchControl.value.trim() ? 'Load 20 more search results' : 'Load 20 more movies' }}</button>
            <p class="load-more-hint">Browse all available results, up to TMDB’s 10,000-result limit.</p>
          </div>
      }
      <p class="tmdb-attribution">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  `,
})
export class DiscoverPage {
  private readonly tmdb = inject(TmdbService);
  private readonly destroyRef = inject(DestroyRef);
  private page = 1;
  protected readonly totalPages = signal(1);
  protected readonly availableResults = signal(0);
  private requestVersion = 0;
  protected readonly categories = CATEGORIES;
  protected readonly genres = GENRES;
  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly movies = signal<readonly Movie[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly missingConfiguration = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly loadMoreError = signal<string | null>(null);
  protected readonly activeCategory = signal<MovieCategory>('popular');
  protected readonly activeGenre = signal<number | null>(null);

  constructor() {
    this.searchControl.valueChanges.pipe(
      startWith(''), debounceTime(300), distinctUntilChanged(),
      tap(() => { this.requestVersion++; this.loading.set(true); this.loadingMore.set(false); this.loadMoreError.set(null); this.errorMessage.set(null); this.missingConfiguration.set(false); this.page = 1; this.totalPages.set(1); this.availableResults.set(0); }),
      switchMap((query) => {
        const version = this.requestVersion;
        const request$ = query.trim() ? this.tmdb.searchMoviePage(query) : this.activeGenre()
          ? this.tmdb.discoverMoviePage(1, [this.activeGenre() as number])
          : this.tmdb.getCategoryMoviePage(this.activeCategory(), 1);
        return request$.pipe(map((response) => ({ version, response, error: null as unknown })), catchError((error: unknown) => of({ version, response: null, error })));
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: ({ version, response, error }) => { if (version !== this.requestVersion) return; if (error || !response) { this.handleError(error); return; } this.movies.set(response.results); this.page = response.page; this.totalPages.set(Math.min(response.totalPages, MAX_TMDB_PAGES)); this.availableResults.set(Math.min(response.totalResults, MAX_TMDB_PAGES * 20)); this.loading.set(false); },
    });
  }

  protected activeCategoryLabel(): string {
    return CATEGORIES.find((category) => category.id === this.activeCategory())?.label ?? 'Popular';
  }
  protected activeGenreName(): string | null {
    return GENRES.find((genre) => genre.id === this.activeGenre())?.name ?? null;
  }
  protected selectCategory(category: MovieCategory): void {
    this.activeCategory.set(category); this.activeGenre.set(null); this.loadFirstPage();
  }
  protected selectGenre(genreId: number | null): void {
    this.activeGenre.set(genreId); this.loadFirstPage();
  }
  protected clearSearch(): void { this.searchControl.setValue(''); }
  protected retry(): void {
    const query = this.searchControl.value.trim();
    if (query) {
      const version = ++this.requestVersion;
      this.loading.set(true);
      this.errorMessage.set(null);
      this.missingConfiguration.set(false);
      this.tmdb.searchMoviePage(query, 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (response) => { if (version !== this.requestVersion) return; this.movies.set(response.results); this.page = response.page; this.totalPages.set(Math.min(response.totalPages, MAX_TMDB_PAGES)); this.availableResults.set(Math.min(response.totalResults, MAX_TMDB_PAGES * 20)); this.loading.set(false); },
        error: (error: unknown) => { if (version === this.requestVersion) this.handleError(error); },
      });
      return;
    }
    this.loadFirstPage();
  }

  protected loadMore(): void {
    if (this.loadingMore() || this.page >= this.totalPages() || this.page >= MAX_TMDB_PAGES) return;
    this.loadingMore.set(true); this.loadMoreError.set(null);
    const version = this.requestVersion;
    const nextPage = this.page + 1;
    const genre = this.activeGenre();
    const query = this.searchControl.value.trim();
    const request$ = query ? this.tmdb.searchMoviePage(query, nextPage) : genre ? this.tmdb.discoverMoviePage(nextPage, [genre]) : this.tmdb.getCategoryMoviePage(this.activeCategory(), nextPage);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (version !== this.requestVersion) return;
        const ids = new Set(this.movies().map((movie) => movie.id));
        this.movies.update((current) => [...current, ...response.results.filter((movie) => !ids.has(movie.id))]);
        this.page = response.page; this.totalPages.set(Math.min(response.totalPages, MAX_TMDB_PAGES)); this.availableResults.set(Math.min(response.totalResults, MAX_TMDB_PAGES * 20)); this.loadingMore.set(false);
      },
      error: () => { if (version !== this.requestVersion) return; this.loadingMore.set(false); this.loadMoreError.set('Could not load more movies. Please try again.'); },
    });
  }

  private loadFirstPage(): void {
    const version = ++this.requestVersion;
    this.page = 1; this.totalPages.set(1); this.availableResults.set(0); this.loading.set(true); this.loadingMore.set(false); this.errorMessage.set(null); this.loadMoreError.set(null);
    const genre = this.activeGenre();
    const request$ = genre ? this.tmdb.discoverMoviePage(1, [genre]) : this.tmdb.getCategoryMoviePage(this.activeCategory(), 1);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => { if (version !== this.requestVersion) return; this.movies.set(response.results); this.page = response.page; this.totalPages.set(Math.min(response.totalPages, MAX_TMDB_PAGES)); this.loading.set(false); },
      error: (error: unknown) => { if (version === this.requestVersion) this.handleError(error); },
    });
  }

  private handleError(error: unknown): void {
    const serviceError = error instanceof TmdbServiceError ? error : new TmdbServiceError('api', 'TMDB could not load movies right now. Please try again.');
    this.movies.set([]); this.loading.set(false);
    this.missingConfiguration.set(serviceError.kind === 'configuration');
    this.errorMessage.set(serviceError.message);
  }
}
