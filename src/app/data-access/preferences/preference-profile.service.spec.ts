import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { RatingService } from '../ratings/rating.service';
import { MovieRating } from '../ratings/rating.models';
import { PreferenceProfileService } from './preference-profile.service';

describe('PreferenceProfileService', () => {
  it('recalculates when the rating signal changes', () => {
    const ratings = signal<readonly MovieRating[]>([]);
    TestBed.configureTestingModule({ providers: [PreferenceProfileService, { provide: RatingService, useValue: { ratings } }] });
    const service = TestBed.inject(PreferenceProfileService);

    expect(service.profile().ratedMovieCount).toBe(0);
    ratings.set([{
      movieId: 1, title: 'Film', rating: 9, genres: ['Drama'], keywords: [], directors: [], actors: [], releaseYear: null, tmdbAverage: 5,
    }]);
    expect(service.profile().ratedMovieCount).toBe(1);
    expect(service.profile().genres.positive[0].name).toBe('Drama');
  });
});
