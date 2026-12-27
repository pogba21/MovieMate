import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CsvParserService } from '../../data-access/history-import/csv-parser.service';
import { MovieMatchingService, MovieMatchResult } from '../../data-access/history-import/movie-matching.service';
import { WatchedHistoryService } from '../../data-access/watched-history/watched-history.service';
import { RatingService } from '../../data-access/ratings/rating.service';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { ImportHistoryPage } from './import-history-page';

describe('ImportHistoryPage', () => {
  let fixture: ComponentFixture<ImportHistoryPage>;
  let addMovieCalls = 0;
  let setRatingCalls = 0;
  const movie = { id: 7, title: 'Confirmed Film', overview: '', posterUrl: null, releaseYear: 2020, voteAverage: 8 };
  const details = {
    id: 7, title: 'Confirmed Film', originalTitle: null, overview: '', posterUrl: null, backdropUrl: null,
    releaseDate: '2020-01-01', releaseYear: 2020, runtimeMinutes: null, voteAverage: 8,
    genres: ['Drama'], keywords: ['family'], director: 'Director', cast: [], productionCompanies: [],
  };
  const match: MovieMatchResult = {
    record: { rowNumber: 2, title: 'Confirmed Film', releaseYear: 2020, source: 'imdb' },
    status: 'exact',
    candidates: [{ movie, yearDifference: 0, score: 1.25 }],
    selectedMovieId: 7,
    confirmed: false,
  };

  beforeEach(async () => {
    localStorage.clear();
    addMovieCalls = 0;
    setRatingCalls = 0;
    await TestBed.configureTestingModule({
      imports: [ImportHistoryPage],
      providers: [
        { provide: CsvParserService, useValue: { parse: () => ({ format: 'imdb', records: [], invalidRows: [] }) } },
        { provide: MovieMatchingService, useValue: { matchRecord: () => of(match) } },
        { provide: WatchedHistoryService, useValue: { movies: () => [], addMovie: () => { addMovieCalls += 1; return true; }, removeMovie: () => true } },
        { provide: RatingService, useValue: { setRating: () => { setRatingCalls += 1; return true; } } },
        { provide: TmdbService, useValue: { getMovieDetails: () => of(details) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ImportHistoryPage);
  });

  it('requires confirmation before saving a matched movie', async () => {
    const page = fixture.componentInstance as unknown as {
      matches: { set: (value: readonly MovieMatchResult[]) => void };
      confirmMatch: (index: number) => void;
      saveConfirmed: () => Promise<void>;
    };
    page.matches.set([match]);
    await page.saveConfirmed();
    expect(addMovieCalls).toBe(0);

    page.confirmMatch(0);
    await page.saveConfirmed();
    expect(addMovieCalls).toBe(1);
  });

  it('imports the personal rating after the matched movie is confirmed', async () => {
    const page = fixture.componentInstance as unknown as {
      matches: { set: (value: readonly MovieMatchResult[]) => void };
      confirmMatch: (index: number) => void;
      saveConfirmed: () => Promise<void>;
    };
    page.matches.set([{ ...match, record: { ...match.record, rating: 9 } }]);
    page.confirmMatch(0);
    await page.saveConfirmed();

    expect(addMovieCalls).toBe(1);
    expect(setRatingCalls).toBe(1);
  });
});
