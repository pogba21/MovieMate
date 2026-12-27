import { MovieDetails } from '../tmdb/tmdb.models';
import { MovieRating } from '../ratings/rating.models';
import { buildPreferenceProfile } from '../preferences/preference-profile';
import { buildRecommendations } from './recommendation-engine';

describe('recommendation engine', () => {
  const movie = (id: number, overrides: Partial<MovieDetails> = {}): MovieDetails => ({
    id, title: `Movie ${id}`, originalTitle: null, overview: '', posterUrl: null, backdropUrl: null,
    releaseDate: '2020-01-01', releaseYear: 2020, runtimeMinutes: null, voteAverage: 7, voteCount: 1000,
    genres: [], keywords: [], director: null, cast: [], productionCompanies: [], ...overrides,
  });
  const rating = (id: number, score: number, metadata: Partial<MovieRating>): MovieRating => ({
    movieId: id, title: `Rated ${id}`, rating: score, genres: [], keywords: [], directors: [], actors: [], releaseYear: 2020, tmdbAverage: 7, ...metadata,
  });

  it('increases scores for positive genre preferences and decreases negative ones', () => {
    const positiveProfile = buildPreferenceProfile([
      rating(1, 9, { genres: ['Drama'] }), rating(2, 8, { genres: ['Drama'] }), rating(3, 7, { genres: ['Drama'] }),
    ]);
    const negativeProfile = buildPreferenceProfile([
      rating(1, 1, { genres: ['Horror'] }), rating(2, 2, { genres: ['Horror'] }), rating(3, 3, { genres: ['Horror'] }),
    ]);

    const positive = buildRecommendations([movie(10, { genres: ['Drama'] }), movie(11, { genres: ['Comedy'] })], positiveProfile, new Set());
    const negative = buildRecommendations([movie(12, { genres: ['Horror'] }), movie(13, { genres: ['Comedy'] })], negativeProfile, new Set());

    expect(positive[0].movie.id).toBe(10);
    expect(positive[0].score).toBeGreaterThan(positive[1].score);
    expect(negative[1].score).toBeLessThan(negative[0].score);
  });

  it('uses keyword, director and actor matches in explanations', () => {
    const profile = buildPreferenceProfile([
      rating(1, 9, { keywords: ['space'], directors: ['A Director'], actors: ['A Actor'] }),
      rating(2, 8, { keywords: ['space'], directors: ['A Director'], actors: ['A Actor'] }),
      rating(3, 7, { keywords: ['space'], directors: ['A Director'], actors: ['A Actor'] }),
    ]);
    const result = buildRecommendations([movie(20, { keywords: ['space'], director: 'A Director', cast: [{ id: 1, name: 'A Actor', character: '', profileUrl: null }] })], profile, new Set())[0];

    expect(result.score).toBeGreaterThan(0);
    expect(result.explanation).toContain('keyword');
    expect(result.breakdown.some((factor) => factor.factor === 'directors' && factor.positiveMatches.includes('A Director'))).toBe(true);
    expect(result.breakdown.some((factor) => factor.factor === 'actors' && factor.positiveMatches.includes('A Actor'))).toBe(true);
  });

  it('handles missing metadata, exclusions and duplicate candidates safely', () => {
    const profile = buildPreferenceProfile([
      rating(1, 9, { genres: ['Drama'] }), rating(2, 8, { genres: ['Drama'] }), rating(3, 7, { genres: ['Drama'] }),
    ]);
    const results = buildRecommendations([movie(30), movie(30), movie(31, { genres: ['Drama'] })], profile, new Set([31]));

    expect(results).toHaveLength(1);
    expect(results[0].movie.id).toBe(30);
    expect(results[0].breakdown.some((factor) => factor.positiveMatches.length || factor.negativeMatches.length)).toBe(true);
  });

  it('does not reward candidates for missing preference metadata', () => {
    const profile = buildPreferenceProfile([
      rating(1, 9, { genres: ['Drama'] }), rating(2, 8, { genres: ['Drama'] }), rating(3, 7, { genres: ['Drama'] }),
    ]);
    const results = buildRecommendations([
      movie(70, { title: 'Unknown metadata', voteAverage: 8, genres: [] }),
      movie(71, { title: 'Known mismatch', voteAverage: 8, genres: ['Comedy'] }),
    ], profile, new Set(), { maxResults: 2 });

    expect(results[0].score).toBe(results[1].score);
  });

  it('uses diversity penalties to reduce repeated directors', () => {
    const profile = buildPreferenceProfile([
      rating(1, 9, { genres: ['Drama'] }), rating(2, 8, { genres: ['Drama'] }), rating(3, 7, { genres: ['Drama'] }),
    ]);
    const results = buildRecommendations([
      movie(40, { title: 'Series One', genres: ['Drama'], director: 'Same Director' }),
      movie(41, { title: 'Series Two', genres: ['Drama'], director: 'Same Director' }),
      movie(42, { title: 'Different Film', genres: ['Drama'], director: 'Different Director' }),
    ], profile, new Set(), { maxResults: 3 });

    expect(new Set(results.map((result) => result.movie.director)).size).toBe(2);
  });

  it('does not treat unrelated titles with a shared opening as one franchise', () => {
    const profile = buildPreferenceProfile([
      rating(1, 9, { keywords: ['cinema'] }), rating(2, 8, { keywords: ['cinema'] }), rating(3, 7, { keywords: ['cinema'] }),
    ]);
    const results = buildRecommendations([
      movie(60, { title: 'The Last Duel', keywords: ['cinema'], voteAverage: 8 }),
      movie(61, { title: 'The Last Samurai', keywords: ['cinema'], voteAverage: 8 }),
    ], profile, new Set(), { maxResults: 2 });

    expect(results.map((result) => result.movie.id)).toEqual([60, 61]);
    expect(results[1].score).toBe(results[0].score);
  });

  it('returns deterministic cold-start fallback recommendations', () => {
    const profile = buildPreferenceProfile([]);
    const candidates = [movie(50, { voteAverage: 9 }), movie(51, { voteAverage: 7 })];
    const first = buildRecommendations(candidates, profile, new Set());
    const second = buildRecommendations(candidates, profile, new Set());

    expect(first[0].personalized).toBe(false);
    expect(first[0].explanation).toContain('fallback');
    expect(first.map((item) => item.movie.id)).toEqual(second.map((item) => item.movie.id));
  });
});
