import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CsvParserService } from '../../data-access/history-import/csv-parser.service';
import { MovieMatchingService, MovieMatchResult } from '../../data-access/history-import/movie-matching.service';
import { WatchedHistoryService } from '../../data-access/watched-history/watched-history.service';
import { ImportHistoryPage } from './import-history-page';

describe('ImportHistoryPage', () => {
  let fixture: ComponentFixture<ImportHistoryPage>;
  let addMovieCalls = 0;
  const movie = { id: 7, title: 'Confirmed Film', overview: '', posterUrl: null, releaseYear: 2020, voteAverage: 8 };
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
    await TestBed.configureTestingModule({
      imports: [ImportHistoryPage],
      providers: [
        { provide: CsvParserService, useValue: { parse: () => ({ format: 'imdb', records: [], invalidRows: [] }) } },
        { provide: MovieMatchingService, useValue: { matchRecord: () => of(match) } },
        { provide: WatchedHistoryService, useValue: { movies: () => [], addMovie: () => { addMovieCalls += 1; return true; }, removeMovie: () => true } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ImportHistoryPage);
  });

  it('requires confirmation before saving a matched movie', () => {
    const page = fixture.componentInstance as unknown as { matches: { set: (value: readonly MovieMatchResult[]) => void }; confirmMatch: (index: number) => void; saveConfirmed: () => void };
    page.matches.set([match]);
    page.saveConfirmed();
    expect(addMovieCalls).toBe(0);

    page.confirmMatch(0);
    page.saveConfirmed();
    expect(addMovieCalls).toBe(1);
  });
});
