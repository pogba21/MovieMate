import { TestBed } from '@angular/core/testing';
import { MovieDetails } from '../tmdb/tmdb.models';
import { RatingService } from './rating.service';

describe('RatingService', () => {
  const movie: MovieDetails = {
    id: 101, title: 'Rated Film', originalTitle: null, overview: '', posterUrl: null, backdropUrl: null,
    releaseDate: '2020-01-01', releaseYear: 2020, runtimeMinutes: null, voteAverage: 7.5,
    genres: ['Drama', 'Mystery'], keywords: ['identity'], director: 'Director One',
    cast: [{ id: 1, name: 'Actor One', character: '', profileUrl: null }], productionCompanies: [],
  };

  beforeEach(() => localStorage.clear());

  it('creates, updates and removes a rating while persisting it', () => {
    TestBed.configureTestingModule({ providers: [RatingService] });
    const service = TestBed.inject(RatingService);

    expect(service.setRating(movie, 8)).toBe(true);
    expect(service.ratingFor(101)).toBe(8);
    expect(service.setRating(movie, 4)).toBe(true);
    expect(service.ratings()).toHaveLength(1);
    expect(service.ratingFor(101)).toBe(4);
    expect(JSON.parse(localStorage.getItem('moviemate.ratings.v1') ?? 'null')[0].rating).toBe(4);
    expect(service.removeRating(101)).toBe(true);
    expect(service.ratingFor(101)).toBeNull();
  });

  it('rejects invalid ratings and corrupted storage', () => {
    TestBed.configureTestingModule({ providers: [RatingService] });
    const service = TestBed.inject(RatingService);
    expect(service.setRating(movie, 0)).toBe(false);
    expect(service.setRating(movie, 10.5)).toBe(false);

    localStorage.setItem('moviemate.ratings.v1', '{bad');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [RatingService] });
    expect(TestBed.inject(RatingService).ratings()).toEqual([]);
  });
});
