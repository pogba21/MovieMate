import {
  EvaluationCatalogMovie,
  EvaluationMetricName,
  EvaluationRecommendation,
  MetricResult,
} from './evaluation.models';

/**
 * Precision@K uses unique valid recommendation IDs, but retains K as the
 * denominator. Therefore a list shorter than K is not silently treated as a
 * full K-item list. Invalid K values produce an undefined result.
 */
export function precisionAtK(
  recommendations: readonly EvaluationRecommendation[],
  relevantMovieIds: ReadonlySet<number> | readonly number[],
  k: number,
): MetricResult {
  if (!isValidK(k)) return undefinedMetric('precision@k', k);

  const relevantIds = toValidIdSet(relevantMovieIds);
  const recommendedIds = uniqueValidIds(recommendations).slice(0, k);
  const relevantCount = recommendedIds.filter((movieId) => relevantIds.has(movieId)).length;
  return definedMetric('precision@k', relevantCount / k, k);
}

/** Recall@K is undefined when there are no relevant movies in the evaluation set. */
export function recallAtK(
  recommendations: readonly EvaluationRecommendation[],
  relevantMovieIds: ReadonlySet<number> | readonly number[],
  k: number,
): MetricResult {
  if (!isValidK(k)) return undefinedMetric('recall@k', k);

  const relevantIds = toValidIdSet(relevantMovieIds);
  if (!relevantIds.size) return undefinedMetric('recall@k', k);

  const recommendedIds = uniqueValidIds(recommendations).slice(0, k);
  const relevantCount = recommendedIds.filter((movieId) => relevantIds.has(movieId)).length;
  return definedMetric('recall@k', relevantCount / relevantIds.size, k);
}

/**
 * NDCG@K uses graded relevance and the standard gain formula. Negative and
 * non-finite relevance values are treated as zero. Duplicate recommendations
 * are counted once, using their first occurrence. NDCG is undefined when the
 * ideal DCG is zero.
 */
export function ndcgAtK(
  recommendations: readonly EvaluationRecommendation[],
  relevanceByMovieId: ReadonlyMap<number, number>,
  k: number,
): MetricResult {
  if (!isValidK(k)) return undefinedMetric('ndcg@k', k);

  const relevance = new Map<number, number>();
  for (const [movieId, value] of relevanceByMovieId) {
    if (isValidMovieId(movieId)) relevance.set(movieId, sanitizeRelevance(value));
  }

  const idealRelevances = [...relevance.values()].sort((first, second) => second - first).slice(0, k);
  const idealDcg = discountedGain(idealRelevances);
  if (idealDcg === 0) return undefinedMetric('ndcg@k', k);

  const recommendedRelevances = uniqueValidIds(recommendations)
    .slice(0, k)
    .map((movieId) => relevance.get(movieId) ?? 0);
  return definedMetric('ndcg@k', discountedGain(recommendedRelevances) / idealDcg, k);
}

/** Catalog coverage is undefined when the eligible catalog has no valid IDs. */
export function catalogCoverage(
  recommendationLists: readonly (readonly EvaluationRecommendation[])[],
  eligibleCatalogIds: ReadonlySet<number> | readonly number[],
): MetricResult {
  const eligibleIds = toValidIdSet(eligibleCatalogIds);
  if (!eligibleIds.size) return undefinedMetric('catalog-coverage', null);

  const recommendedIds = new Set<number>();
  for (const recommendations of recommendationLists) {
    for (const movieId of uniqueValidIds(recommendations)) {
      if (eligibleIds.has(movieId)) recommendedIds.add(movieId);
    }
  }
  return definedMetric('catalog-coverage', recommendedIds.size / eligibleIds.size, null);
}

/**
 * Intra-list diversity is the mean pairwise dissimilarity. For each pair,
 * Jaccard similarity is calculated only for metadata dimensions where both
 * movies have values. Missing dimensions therefore contribute no evidence;
 * when neither dimension can be compared, that pair contributes zero
 * dissimilarity rather than inventing diversity from missing metadata.
 */
export function intraListDiversity(
  recommendations: readonly EvaluationRecommendation[],
  catalogMovies: readonly EvaluationCatalogMovie[],
): MetricResult {
  const catalogById = new Map(
    catalogMovies
      .filter((movie) => isValidMovieId(movie.movieId))
      .map((movie) => [movie.movieId, movie] as const),
  );
  const usableMovies = uniqueValidIds(recommendations)
    .map((movieId) => catalogById.get(movieId))
    .filter((movie): movie is EvaluationCatalogMovie => movie !== undefined);

  if (usableMovies.length < 2) return undefinedMetric('intra-list-diversity', null);

  let pairCount = 0;
  let totalDissimilarity = 0;
  for (let firstIndex = 0; firstIndex < usableMovies.length - 1; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < usableMovies.length; secondIndex += 1) {
      totalDissimilarity += pairDissimilarity(usableMovies[firstIndex], usableMovies[secondIndex]);
      pairCount += 1;
    }
  }

  return definedMetric('intra-list-diversity', totalDissimilarity / pairCount, null);
}

function pairDissimilarity(first: EvaluationCatalogMovie, second: EvaluationCatalogMovie): number {
  const similarities: number[] = [];
  addComparableSimilarity(similarities, first.genres, second.genres);
  addComparableSimilarity(similarities, first.keywords, second.keywords);
  if (!similarities.length) return 0;
  return 1 - similarities.reduce((sum, similarity) => sum + similarity, 0) / similarities.length;
}

function addComparableSimilarity(target: number[], first: readonly string[], second: readonly string[]): void {
  const firstSet = normalizedSet(first);
  const secondSet = normalizedSet(second);
  if (!firstSet.size || !secondSet.size) return;
  const intersectionSize = [...firstSet].filter((value) => secondSet.has(value)).length;
  const unionSize = new Set([...firstSet, ...secondSet]).size;
  target.push(unionSize ? intersectionSize / unionSize : 0);
}

function discountedGain(relevances: readonly number[]): number {
  return relevances.reduce((sum, relevance, index) => sum + ((2 ** relevance) - 1) / Math.log2(index + 2), 0);
}

function sanitizeRelevance(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function uniqueValidIds(recommendations: readonly EvaluationRecommendation[]): number[] {
  const ids = new Set<number>();
  for (const recommendation of recommendations) {
    if (isValidMovieId(recommendation.movieId)) ids.add(recommendation.movieId);
  }
  return [...ids];
}

function toValidIdSet(ids: ReadonlySet<number> | readonly number[]): Set<number> {
  return new Set([...ids].filter(isValidMovieId));
}

function normalizedSet(values: readonly string[]): Set<string> {
  return new Set(values.map((value) => value.trim().toLocaleLowerCase()).filter(Boolean));
}

function isValidMovieId(value: number): value is number {
  return Number.isInteger(value) && value > 0;
}

function isValidK(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function definedMetric(metric: EvaluationMetricName, value: number, k: number | null): MetricResult {
  return { metric, value, k, defined: true };
}

function undefinedMetric(metric: EvaluationMetricName, k: number | null): MetricResult {
  return { metric, value: undefined, k, defined: false };
}
