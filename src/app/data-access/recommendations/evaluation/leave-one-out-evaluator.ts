import { buildPreferenceProfile } from '../../preferences/preference-profile';
import { MovieRating } from '../../ratings/rating.models';
import { buildRecommendations } from '../recommendation-engine';
import {
  EvaluationAlgorithm,
  EvaluationFoldResult,
  EvaluationMetricName,
  EvaluationRecommendation,
  EvaluationReport,
  MetricResult,
  OfflineEvaluationAggregate,
  OfflineEvaluationDataset,
  OfflineEvaluationReport,
} from './evaluation.models';
import { catalogCoverage, ndcgAtK, precisionAtK, recallAtK } from './evaluation-metrics';
import { rankByPopularity } from './popularity-baseline';

const evaluationKs = [5, 10] as const;
const minimumTrainingRatings = 3;

/**
 * Runs deterministic leave-one-out evaluation entirely over supplied data.
 * Only positive/relevant ratings at or above metadata.relevanceThreshold form
 * held-out folds. Candidate retrieval is reported separately from ranking.
 */
export function evaluateLeaveOneOut(dataset: OfflineEvaluationDataset): OfflineEvaluationReport {
  const ratings = uniqueValidRatings(dataset.ratings);
  const candidates = uniqueValidCandidates(dataset.candidateMovies);
  const folds = ratings
    .filter((rating) => rating.rating >= dataset.metadata.relevanceThreshold)
    .map((heldOutRating) => evaluateFold(heldOutRating, ratings, dataset.watchedMovieIds, candidates));

  const aggregate = aggregateResults(folds);
  return {
    metadata: {
      ...dataset.metadata,
      ratingCount: ratings.length,
      candidateCatalogSize: candidates.length,
    },
    metrics: aggregate.personalized.metrics,
    folds,
    aggregate,
  };
}

function evaluateFold(
  heldOutRating: MovieRating,
  ratings: readonly MovieRating[],
  watchedMovieIds: readonly number[],
  candidates: readonly OfflineEvaluationDataset['candidateMovies'][number][],
): EvaluationFoldResult {
  const trainingRatings = ratings.filter((rating) => rating.movieId !== heldOutRating.movieId);
  const trainingRatedIds = new Set(trainingRatings.map((rating) => rating.movieId));
  const heldOutMovieId = heldOutRating.movieId;
  const trainingWatchedIds = new Set(watchedMovieIds.filter((movieId) => movieId !== heldOutMovieId));
  const excludedIds = new Set([...trainingRatedIds, ...trainingWatchedIds]);
  const profile = buildPreferenceProfile(trainingRatings);
  const candidateRetrievalSuccess = candidates.some((movie) => movie.id === heldOutMovieId);
  const eligibleCandidates = candidates.filter((movie) => !excludedIds.has(movie.id));
  const personalized = buildRecommendations(eligibleCandidates, profile, excludedIds, { maxResults: 10 });
  const popularity = rankByPopularity(eligibleCandidates, excludedIds).slice(0, 10);
  const personalizedRecommendations = toEvaluationRecommendations(personalized.map((item) => item.movie.id));
  const popularityRecommendations = toEvaluationRecommendations(popularity.map((movie) => movie.id));
  const relevantIds = [heldOutMovieId];
  const relevanceByMovieId = new Map([[heldOutMovieId, heldOutRating.rating]]);
  const rankingCanBeEvaluated = candidateRetrievalSuccess && profile.isReliable;
  const rankingMetrics = rankingCanBeEvaluated
    ? metricsFor(personalizedRecommendations, relevantIds, relevanceByMovieId)
    : undefinedMetrics();
  const popularityMetrics = candidateRetrievalSuccess
    ? metricsFor(popularityRecommendations, relevantIds, relevanceByMovieId)
    : undefinedMetrics();

  return {
    heldOutMovieId,
    heldOutRating: heldOutRating.rating,
    trainingRatingCount: trainingRatings.length,
    status: !candidateRetrievalSuccess
      ? 'candidate-retrieval-failure'
      : profile.isReliable ? 'evaluated' : 'cold-start',
    coldStart: !profile.isReliable,
    candidateRetrievalSuccess,
    personalizedRank: rankOf(personalizedRecommendations, heldOutMovieId),
    popularityRank: rankOf(popularityRecommendations, heldOutMovieId),
    personalizedMetrics: rankingMetrics,
    popularityMetrics,
  };
}

function metricsFor(
  recommendations: readonly EvaluationRecommendation[],
  relevantIds: readonly number[],
  relevanceByMovieId: ReadonlyMap<number, number>,
): readonly MetricResult[] {
  return evaluationKs.flatMap((k) => [
    precisionAtK(recommendations, relevantIds, k),
    recallAtK(recommendations, relevantIds, k),
    ndcgAtK(recommendations, relevanceByMovieId, k),
  ]);
}

function undefinedMetrics(): readonly MetricResult[] {
  return evaluationKs.flatMap((k) => [
    undefinedMetric('precision@k', k),
    undefinedMetric('recall@k', k),
    undefinedMetric('ndcg@k', k),
  ]);
}

function aggregateResults(folds: readonly EvaluationFoldResult[]): OfflineEvaluationAggregate {
  return {
    foldCount: folds.length,
    candidateRetrievalSuccessCount: folds.filter((fold) => fold.candidateRetrievalSuccess).length,
    candidateRetrievalFailureCount: folds.filter((fold) => !fold.candidateRetrievalSuccess).length,
    coldStartFoldCount: folds.filter((fold) => fold.coldStart).length,
    personalized: {
      algorithm: 'personalized',
      metrics: averageMetrics(folds.map((fold) => fold.personalizedMetrics)),
      evaluatedFoldCount: folds.filter((fold) => fold.status === 'evaluated').length,
    },
    popularity: {
      algorithm: 'popularity',
      // Compare both algorithms on identical folds where the personalized profile is reliable.
      // Cold-start popularity results remain available on each fold, but are not mixed into this aggregate.
      metrics: averageMetrics(folds.filter((fold) => fold.status === 'evaluated').map((fold) => fold.popularityMetrics)),
      evaluatedFoldCount: folds.filter((fold) => fold.status === 'evaluated').length,
    },
  };
}

function averageMetrics(metricSets: readonly (readonly MetricResult[])[]): readonly MetricResult[] {
  const metricNames: readonly { name: EvaluationMetricName; k: number }[] = evaluationKs.flatMap((k) => [
    { name: 'precision@k', k }, { name: 'recall@k', k }, { name: 'ndcg@k', k },
  ]);
  return metricNames.map(({ name, k }) => {
    const values = metricSets.flatMap((metrics) => metrics
      .filter((metric) => metric.metric === name && metric.k === k && metric.defined && metric.value !== undefined)
      .map((metric) => metric.value as number));
    return values.length
      ? { metric: name, value: values.reduce((sum, value) => sum + value, 0) / values.length, k, defined: true }
      : undefinedMetric(name, k);
  });
}

function toEvaluationRecommendations(movieIds: readonly number[]): readonly EvaluationRecommendation[] {
  return movieIds.map((movieId) => ({ movieId }));
}

function rankOf(recommendations: readonly EvaluationRecommendation[], movieId: number): number | null {
  const index = recommendations.findIndex((recommendation) => recommendation.movieId === movieId);
  return index === -1 ? null : index + 1;
}

function uniqueValidRatings(ratings: readonly MovieRating[]): MovieRating[] {
  const ids = new Set<number>();
  return ratings.filter((rating) => {
    if (!isValidRating(rating) || ids.has(rating.movieId)) return false;
    ids.add(rating.movieId);
    return true;
  });
}

function uniqueValidCandidates(candidates: readonly OfflineEvaluationDataset['candidateMovies'][number][]): OfflineEvaluationDataset['candidateMovies'] {
  const ids = new Set<number>();
  return candidates.filter((movie) => {
    if (!Number.isInteger(movie.id) || movie.id <= 0 || ids.has(movie.id)) return false;
    ids.add(movie.id);
    return true;
  });
}

function isValidRating(rating: MovieRating): boolean {
  return Number.isInteger(rating.movieId) && rating.movieId > 0
    && Number.isInteger(rating.rating) && rating.rating >= 1 && rating.rating <= 10;
}

function undefinedMetric(metric: EvaluationMetricName, k: number): MetricResult {
  return { metric, value: undefined, k, defined: false };
}
