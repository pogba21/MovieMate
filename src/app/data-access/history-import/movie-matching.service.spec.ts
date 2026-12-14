import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Movie } from '../tmdb/tmdb.models';
import { TmdbService } from '../tmdb/tmdb.service';
import { ImportedMovieRecord } from './csv.models';
import { MovieMatchingService } from './movie-matching.service';

describe('MovieMatchingService', () => {
  const movie = (id: number, title: string, releaseYear: number): Movie => ({ id, title, releaseYear, overview: '', posterUrl: null, voteAverage: 7 });
  const record: ImportedMovieRecord = { rowNumber: 2, title: 'Arrival', releaseYear: 2016, source: 'letterboxd' };

  it('uses title and release year for an exact match', () => {
    TestBed.configureTestingModule({ providers: [MovieMatchingService, { provide: TmdbService, useValue: { searchMovies: () => of([movie(1, 'Arrival', 2016)]) } }] });
    const service = TestBed.inject(MovieMatchingService);

    service.matchRecord(record).subscribe((result) => {
      expect(result.status).toBe('exact');
      expect(result.selectedMovieId).toBe(1);
      expect(result.confirmed).toBe(false);
    });
  });

  it('does not preselect similarly scored candidates', () => {
    TestBed.configureTestingModule({ providers: [MovieMatchingService, { provide: TmdbService, useValue: { searchMovies: () => of([movie(1, 'Arrival', 2016), movie(2, 'Arrival', 2016)]) } }] });
    const service = TestBed.inject(MovieMatchingService);

    service.matchRecord(record).subscribe((result) => {
      expect(result.status).toBe('ambiguous');
      expect(result.selectedMovieId).toBeNull();
    });
  });
});
