import { MovieDetails } from '../../tmdb/tmdb.models';
import { MovieRating } from '../../ratings/rating.models';
import { evaluateLeaveOneOut } from './leave-one-out-evaluator';
import { rankByPopularity } from './popularity-baseline';
import { OfflineEvaluationDataset } from './evaluation.models';

describe('offline leave-one-out evaluator', () => {
  const movie = (id: number, voteAverage = 7, voteCount = 100, popularity = 10): MovieDetails => ({
    id, title: `Movie ${id}`, originalTitle: null, overview: '', posterUrl: null, backdropUrl: null,
    releaseDate: '2020-01-01', releaseYear: 2020, runtimeMinutes: null, voteAverage, voteCount, popularity,
    genres: ['Drama'], keywords: ['story'], director: null, cast: [], productionCompanies: [],
  });

  const rating = (movieId: number, score: number, genres: readonly string[] = ['Drama']): MovieRating => ({
    movieId, title: `Rated ${movieId}`, rating: score, genres, keywords: ['story'], directors: [], actors: [],
    releaseYear: 2020, tmdbAverage: 7,
  });

  const dataset = (ratings: readonly MovieRating[], candidates: readonly MovieDetails[] = [movie(1), movie(2), movie(3), movie(4)]): OfflineEvaluationDataset => ({
    metadata: {
      datasetId: 'synthetic-stage-2-fixture', datasetType: 'synthetic', ratingCount: ratings.length,
      candidateCatalogSize: candidates.length, relevanceThreshold: 7, evaluationVersion: 'stage-2-test',
    },
    ratings, watchedMovieIds: [], candidateMovies: candidates,
  });

  it('creates one fold per eligible positive rating and excludes the held-out rating from the profile', () => {
    const report = evaluateLeaveOneOut(dataset([
      rating(1, 9, ['Drama']), rating(2, 8, ['Comedy']), rating(3, 4, ['Horror']),
    ]));

    expect(report.folds.map((fold) => fold.heldOutMovieId)).toEqual([1, 2]);
    expect(report.folds.every((fold) => fold.trainingRatingCount === 2)).toBe(true);
    expect(report.folds.every((fold) => fold.status === 'cold-start')).toBe(true);
    expect(report.aggregate.personalized.metrics.every((metric) => !metric.defined)).toBe(true);
    // The aggregate comparison must use the same reliable-profile folds for both algorithms.
    expect(report.aggregate.popularity.metrics.every((metric) => !metric.defined)).toBe(true);
    expect(report.aggregate.popularity.evaluatedFoldCount).toBe(0);
  });

  it('keeps the held-out movie eligible while excluding training-rated and watched movies', () => {
    const report = evaluateLeaveOneOut(dataset([
      rating(1, 9), rating(2, 8), rating(3, 7), rating(4, 6),
    ]));

    const fold = report.folds.find((item) => item.heldOutMovieId === 1);
    expect(fold?.status).toBe('evaluated');
    expect(fold?.candidateRetrievalSuccess).toBe(true);
    expect(fold?.personalizedRank).not.toBeNull();
    expect(fold?.popularityRank).not.toBeNull();
  });

  it('excludes watched training movies without excluding the held-out movie', () => {
    const report = evaluateLeaveOneOut({ ...dataset([rating(1, 9), rating(2, 8), rating(3, 7), rating(4, 6)]), watchedMovieIds: [1, 2] });
    const heldOutOne = report.folds.find((fold) => fold.heldOutMovieId === 1);
    const heldOutTwo = report.folds.find((fold) => fold.heldOutMovieId === 2);

    expect(heldOutOne?.candidateRetrievalSuccess).toBe(true);
    expect(heldOutTwo?.candidateRetrievalSuccess).toBe(true);
    expect(heldOutOne?.personalizedRank).not.toBe(2);
  });

  it('reports candidate retrieval failure separately from ranking failure', () => {
    const report = evaluateLeaveOneOut(dataset([rating(1, 9), rating(2, 8), rating(3, 7), rating(4, 6)], [movie(2), movie(3), movie(4)]));
    const fold = report.folds.find((item) => item.heldOutMovieId === 1);

    expect(fold?.status).toBe('candidate-retrieval-failure');
    expect(fold?.candidateRetrievalSuccess).toBe(false);
    expect(fold?.personalizedRank).toBeNull();
    expect(fold?.popularityRank).toBeNull();
    expect(fold?.personalizedMetrics.every((metric) => !metric.defined)).toBe(true);
    expect(fold?.popularityMetrics.every((metric) => !metric.defined)).toBe(true);
    expect(report.aggregate.candidateRetrievalFailureCount).toBe(1);
  });

  it('uses the same candidate universe for both ranking algorithms', () => {
    const report = evaluateLeaveOneOut(dataset([rating(1, 9), rating(2, 8), rating(3, 7), rating(4, 6)]));
    const fold = report.folds.find((item) => item.heldOutMovieId === 1);

    expect(fold?.candidateRetrievalSuccess).toBe(true);
    expect(fold?.personalizedRank).toBeGreaterThan(0);
    expect(fold?.popularityRank).toBeGreaterThan(0);
  });

  it('handles empty, malformed and below-threshold datasets without fabricating folds', () => {
    const empty = evaluateLeaveOneOut(dataset([]));
    const invalid = evaluateLeaveOneOut(dataset([{ ...rating(1, 9), movieId: 0 }, { ...rating(2, 4), rating: 11 }]));

    expect(empty.folds).toEqual([]);
    expect(empty.aggregate.foldCount).toBe(0);
    expect(invalid.folds).toEqual([]);
  });

  it('produces identical results for repeated evaluation', () => {
    const input = dataset([rating(1, 9), rating(2, 8), rating(3, 7), rating(4, 6)]);
    expect(evaluateLeaveOneOut(input)).toEqual(evaluateLeaveOneOut(input));
  });

  it('keeps the popularity baseline deterministic and independent of profile data', () => {
    const candidates = [movie(1, 9, 0, 0), movie(2, 8, 1000, 10), movie(3, 8, 1000, 10)];
    const first = rankByPopularity(candidates, new Set([99]));
    const second = rankByPopularity(candidates, new Set([99]));

    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
    expect(first.map((item) => item.id)).toEqual([2, 3, 1]);
    expect(rankByPopularity(candidates, new Set([2])).map((item) => item.id)).not.toContain(2);
  });
});
