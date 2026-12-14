import { MovieRating } from '../ratings/rating.models';
import { buildPreferenceProfile } from './preference-profile';

describe('buildPreferenceProfile', () => {
  const rating = (movieId: number, score: number, genres: readonly string[], actors: readonly string[] = []): MovieRating => ({
    movieId, title: `Movie ${movieId}`, rating: score, genres, keywords: [], directors: [], actors, releaseYear: 2000, tmdbAverage: 7,
  });

  it('applies positive, negative and neutral rating influence', () => {
    const profile = buildPreferenceProfile([
      rating(1, 10, ['Drama']),
      rating(2, 1, ['Horror']),
      rating(3, 5, ['Comedy']),
    ]);

    expect(profile.genres.positive[0].name).toBe('Drama');
    expect(profile.genres.positive[0].weight).toBeCloseTo(5 / 9);
    expect(profile.genres.negative[0].name).toBe('Horror');
    expect(profile.genres.negative[0].weight).toBeCloseTo(4 / 9);
    expect(profile.genres.positive.some((item) => item.name === 'Comedy')).toBe(false);
    expect(profile.isReliable).toBe(true);
  });

  it('shares a movie contribution across multiple genres and actors', () => {
    const profile = buildPreferenceProfile([rating(1, 10, ['Drama', 'Mystery'], ['Actor A', 'Actor B'])]);

    expect(profile.genres.positive[0].weight).toBeCloseTo(0.5);
    expect(profile.genres.positive[1].weight).toBeCloseTo(0.5);
    expect(profile.actors.positive[0].weight).toBeCloseTo(0.5);
    expect(profile.actors.positive[1].weight).toBeCloseTo(0.5);
  });

  it('normalizes competing weights and identifies insufficient data', () => {
    const profile = buildPreferenceProfile([rating(1, 8, ['Drama']), rating(2, 7, ['Drama']), rating(3, 6, ['Comedy'])]);
    const total = [...profile.genres.positive, ...profile.genres.negative].reduce((sum, item) => sum + item.weight, 0);

    expect(total).toBeCloseTo(1);
    expect(buildPreferenceProfile([rating(1, 8, ['Drama'])]).isReliable).toBe(false);
  });

  it('handles missing metadata without fabricating preferences', () => {
    const profile = buildPreferenceProfile([rating(1, 8, [], [])]);

    expect(profile.genres.positive).toEqual([]);
    expect(profile.actors.positive).toEqual([]);
    expect(profile.releasePeriods.positive).toEqual([{ name: '2000s', weight: 1 }]);
  });
});
