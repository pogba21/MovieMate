import { Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CsvParserService } from '../../data-access/history-import/csv-parser.service';
import { ImportedMovieRecord, InvalidCsvRow } from '../../data-access/history-import/csv.models';
import { MovieMatchCandidate, MovieMatchResult, MovieMatchingService } from '../../data-access/history-import/movie-matching.service';
import { WatchedHistoryService } from '../../data-access/watched-history/watched-history.service';
import { RatingService } from '../../data-access/ratings/rating.service';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { WatchedMovie } from '../../data-access/watched-history/watched-history.models';
import { Movie } from '../../data-access/tmdb/tmdb.models';
import { MovieCardComponent } from '../../shared/components/movie-card/movie-card';

@Component({
  imports: [MovieCardComponent],
  selector: 'app-import-history-page',
  styleUrl: './import-history-page.scss',
  template: `
    <section class="history-page" aria-labelledby="history-title">
      <div class="page-heading">
        <p class="eyebrow">Build your profile</p>
        <h1 id="history-title">Import your watched history.</h1>
        <p class="intro-copy">Bring in a Letterboxd or IMDb CSV export so MovieMate can learn what you have already seen.</p>
      </div>

      <div class="upload-panel">
        <label class="upload-control" for="history-file">Choose a CSV file</label>
        <input id="history-file" type="file" accept=".csv,text/csv" (change)="selectFile($event)" />
        <p class="support-copy">Supported exports: Letterboxd diary/watched CSV and IMDb ratings/watchlist CSV. Ratings are imported when present (IMDb 1–10; Letterboxd 0.5–5 converted to 1–10). Maximum file size: 5 MB.</p>
      </div>

      @if (fileError()) { <p class="feedback error" role="alert">{{ fileError() }}</p> }
      @if (feedback()) { <p class="feedback" role="status" aria-live="polite">{{ feedback() }}</p> }

      @if (processing()) {
        <div class="progress-panel" role="status" aria-live="polite">
          <p>Matching movies with TMDB… {{ progress() }}%</p>
          <div class="progress-track"><div class="progress-value" [style.width.%]="progress()"></div></div>
        </div>
      }
      @if (saving()) { <p class="feedback" role="status" aria-live="polite">Saving confirmed movies and importing available ratings…</p> }

      @if (records().length || invalidRows().length) {
        <section class="import-results" aria-labelledby="preview-title">
          <div class="section-heading">
            <div>
              <p class="eyebrow">Review before saving</p>
              <h2 id="preview-title">Import preview</h2>
            </div>
            <p class="summary">{{ records().length }} valid record{{ records().length === 1 ? '' : 's' }} · {{ invalidRows().length }} invalid</p>
          </div>

          @if (invalidRows().length) {
            <div class="invalid-rows" role="alert">
              <h3>Rows needing attention</h3>
              @for (row of invalidRows(); track row.rowNumber) { <p>Row {{ row.rowNumber }}: {{ row.message }}</p> }
            </div>
          }

          @if (matches().length) {
            <div class="match-list">
              @for (match of matches(); track match.record.rowNumber; let index = $index) {
                <article class="match-row">
                  <div class="match-copy">
                    <strong>{{ match.record.title }}</strong>
                    <span>{{ match.record.releaseYear ?? 'Year unavailable' }} · {{ statusLabel(match) }}@if (match.record.rating !== null && match.record.rating !== undefined) { · Your rating: {{ match.record.rating }}/10 }</span>
                  </div>
                  @if (match.candidates.length) {
                    @if (selectedCandidate(match); as candidate) {
                      <div class="candidate-preview">
                        @if (candidate.movie.posterUrl) {
                          <img [src]="candidate.movie.posterUrl" [alt]="candidate.movie.title + ' poster'" loading="lazy" />
                        } @else {
                          <div class="candidate-placeholder" aria-hidden="true">No poster</div>
                        }
                        <span>{{ candidate.movie.title }}<small>{{ candidate.movie.releaseYear ?? 'Year unavailable' }}</small></span>
                      </div>
                    }
                    <label class="match-select-label" [for]="'match-' + index">TMDB match
                      <select [id]="'match-' + index" [value]="match.selectedMovieId ?? ''" (change)="chooseCandidate(index, $event)" [disabled]="match.confirmed">
                        <option value="">Choose a match</option>
                        @for (candidate of match.candidates; track candidate.movie.id) {
                          <option [value]="candidate.movie.id">{{ candidate.movie.title }}{{ candidate.movie.releaseYear ? ' (' + candidate.movie.releaseYear + ')' : '' }}</option>
                        }
                      </select>
                    </label>
                    <button class="confirm-button" type="button" (click)="confirmMatch(index)" [disabled]="match.confirmed || !match.selectedMovieId">
                      {{ match.confirmed ? 'Confirmed' : 'Confirm match' }}
                    </button>
                  } @else {
                    <span class="status-pill">{{ match.errorMessage ?? 'No TMDB match found' }}</span>
                  }
                </article>
              }
            </div>
            <button class="primary-button" type="button" (click)="saveConfirmed()" [disabled]="!confirmedCount() || processing() || saving()">{{ saving() ? 'Saving…' : 'Save confirmed movies (' + confirmedCount() + ')' }}</button>
          }
        </section>
      }

      <section class="watched-section" aria-labelledby="watched-title">
        <div class="section-heading">
          <div><p class="eyebrow">Your record</p><h2 id="watched-title">Watched history</h2></div>
          <p class="summary">{{ watchedMovies().length }} movie{{ watchedMovies().length === 1 ? '' : 's' }}</p>
        </div>
        @if (!watchedMovies().length) {
          <div class="empty-state"><h3>No watched movies imported yet</h3><p>Confirm matches above and they will appear here for future recommendations.</p></div>
        } @else {
          <div class="watched-grid">
            @for (movie of watchedCardMovies(); track movie.id) {
              <div class="watched-item"><app-movie-card [movie]="movie" /><button class="remove-button" type="button" (click)="removeWatched(movie.id)" [attr.aria-label]="'Remove ' + movie.title + ' from watched history'">Remove</button></div>
            }
          </div>
        }
      </section>
    </section>
  `,
})
export class ImportHistoryPage {
  private readonly parser = inject(CsvParserService);
  private readonly matcher = inject(MovieMatchingService);
  private readonly history = inject(WatchedHistoryService);
  private readonly ratings = inject(RatingService);
  private readonly tmdb = inject(TmdbService);
  private readonly maxFileSize = 5 * 1024 * 1024;

  protected readonly records = signal<readonly ImportedMovieRecord[]>([]);
  protected readonly invalidRows = signal<readonly InvalidCsvRow[]>([]);
  protected readonly matches = signal<readonly MovieMatchResult[]>([]);
  protected readonly watchedMovies = this.history.movies;
  protected readonly watchedCardMovies = computed<readonly Movie[]>(() => this.watchedMovies().map((movie) => this.toCardMovie(movie)));
  protected readonly processing = signal(false);
  protected readonly saving = signal(false);
  protected readonly progress = signal(0);
  protected readonly fileError = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly confirmedCount = computed(() => this.matches().filter((match) => match.confirmed).length);

  protected async selectFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.resetImportState();
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      this.fileError.set('Please choose a CSV file.');
      return;
    }
    if (file.size > this.maxFileSize) {
      this.fileError.set('That CSV file is larger than the 5 MB limit.');
      return;
    }

    const parsed = this.parser.parse(await file.text());
    this.records.set(parsed.records);
    this.invalidRows.set(parsed.invalidRows);
    if (!parsed.records.length) {
      this.fileError.set('No valid movie records were found in this CSV.');
      return;
    }

    this.processing.set(true);
    const results: MovieMatchResult[] = [];
    for (const [index, record] of parsed.records.entries()) {
      results.push(await firstValueFrom(this.matcher.matchRecord(record)));
      this.progress.set(Math.round(((index + 1) / parsed.records.length) * 100));
      this.matches.set([...results]);
    }
    this.processing.set(false);
    this.feedback.set('Review each TMDB match. Nothing is saved until you confirm it.');
  }

  protected chooseCandidate(index: number, event: Event): void {
    const selectedId = Number((event.target as HTMLSelectElement).value);
    this.matches.update((matches) => matches.map((match, matchIndex) => matchIndex === index
      ? { ...match, selectedMovieId: Number.isInteger(selectedId) && selectedId > 0 ? selectedId : null, confirmed: false }
      : match));
  }

  protected confirmMatch(index: number): void {
    this.matches.update((matches) => matches.map((match, matchIndex) => matchIndex === index && match.selectedMovieId !== null
      ? { ...match, confirmed: true }
      : match));
  }

  protected async saveConfirmed(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    const confirmed = this.matches().filter((match) => match.confirmed && match.selectedMovieId !== null);
    let saved = 0;
    let duplicates = 0;
    let importedRatings = 0;
    let skippedRatings = 0;

    try {
      for (const match of confirmed) {
        const candidate = match.candidates.find((item) => item.movie.id === match.selectedMovieId);
        if (!candidate) continue;
        if (this.history.addMovie(WatchedHistoryService.fromMovie(candidate.movie))) saved += 1;
        else duplicates += 1;

        if (match.record.rating !== null && match.record.rating !== undefined) {
          try {
            const details = await firstValueFrom(this.tmdb.getMovieDetails(candidate.movie.id));
            if (this.ratings.setRating(details, match.record.rating)) importedRatings += 1;
            else skippedRatings += 1;
          } catch {
            skippedRatings += 1;
          }
        }
      }

      const messages = [
        `${saved} movie${saved === 1 ? '' : 's'} saved to watched history`,
        `${importedRatings} personal rating${importedRatings === 1 ? '' : 's'} imported`,
      ];
      if (skippedRatings) messages.push(`${skippedRatings} rating${skippedRatings === 1 ? '' : 's'} could not be imported`);
      if (duplicates) messages.push(`${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped`);
      this.feedback.set(messages.join(' · ') + '.');
      this.matches.update((matches) => matches.map((match) => match.confirmed ? { ...match, confirmed: false } : match));
    } finally {
      this.saving.set(false);
    }
  }

  protected removeWatched(movieId: number): void {
    this.history.removeMovie(movieId);
  }

  protected statusLabel(match: MovieMatchResult): string {
    return match.status === 'exact' ? 'Exact match' : match.status === 'probable' ? 'Probable match' : match.status === 'ambiguous' ? 'Ambiguous — review carefully' : 'Could not match';
  }

  protected selectedCandidate(match: MovieMatchResult): MovieMatchCandidate | null {
    return match.candidates.find((candidate) => candidate.movie.id === match.selectedMovieId) ?? null;
  }

  private resetImportState(): void {
    this.fileError.set(null);
    this.feedback.set(null);
    this.records.set([]);
    this.invalidRows.set([]);
    this.matches.set([]);
    this.progress.set(0);
  }

  private toCardMovie(movie: WatchedMovie): Movie {
    return { id: movie.id, title: movie.title, overview: '', posterUrl: movie.posterPath ? `https://image.tmdb.org/t/p/w500${movie.posterPath}` : null, releaseYear: movie.releaseYear, voteAverage: movie.rating };
  }
}
