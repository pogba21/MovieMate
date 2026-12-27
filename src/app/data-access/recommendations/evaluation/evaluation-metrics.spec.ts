import {
  catalogCoverage,
  intraListDiversity,
  ndcgAtK,
  precisionAtK,
  recallAtK,
} from './evaluation-metrics';
import { EvaluationCatalogMovie, EvaluationRecommendation } from './evaluation.models';

describe('recommendation evaluation metrics', () => {
  const recommendation = (movieId: number): EvaluationRecommendation => ({ movieId });

  it('calculates precision using unique IDs and the requested K denominator', () => {
    const result = precisionAtK(
      [recommendation(1), recommendation(1), recommendation(2), recommendation(3)],
      new Set([1, 3]),
      3,
    );

    expect(result).toEqual({ metric: 'precision@k', value: 2 / 3, k: 3, defined: true });
  });

  it('returns zero precision for empty recommendations and handles K larger than the list', () => {
    expect(precisionAtK([], [1], 3).value).toBe(0);
    expect(precisionAtK([recommendation(1)], [1], 3).value).toBeCloseTo(1 / 3);
  });

  it('returns an undefined result for non-positive or non-integer K', () => {
    expect(precisionAtK([recommendation(1)], [1], 0).defined).toBe(false);
    expect(recallAtK([recommendation(1)], [1], -1).defined).toBe(false);
    expect(ndcgAtK([recommendation(1)], new Map([[1, 1]]), 1.5).defined).toBe(false);
  });

  it('calculates recall from unique relevant movie IDs', () => {
    const result = recallAtK(
      [recommendation(1), recommendation(1), recommendation(2)],
      [1, 2, 2, 3],
      2,
    );

    expect(result.value).toBeCloseTo(2 / 3);
  });

  it('returns undefined recall when there are no relevant movies', () => {
    expect(recallAtK([recommendation(1)], [], 5)).toEqual({
      metric: 'recall@k', value: undefined, k: 5, defined: false,
    });
  });

  it('calculates graded NDCG and normalizes against ideal DCG', () => {
    const result = ndcgAtK(
      [recommendation(2), recommendation(1), recommendation(3)],
      new Map([[1, 3], [2, 1], [3, 0]]),
      2,
    );
    const ideal = (2 ** 3 - 1) + (2 ** 1 - 1) / Math.log2(3);
    const actual = (2 ** 1 - 1) + (2 ** 3 - 1) / Math.log2(3);

    expect(result.value).toBeCloseTo(actual / ideal);
  });

  it('clamps negative relevance and returns undefined for zero ideal DCG', () => {
    expect(ndcgAtK([recommendation(1)], new Map([[1, -4], [2, 0]]), 2).defined).toBe(false);
    expect(ndcgAtK([recommendation(1)], new Map([[1, -4]]), 1).defined).toBe(false);
  });

  it('calculates catalog coverage and ignores recommendations outside the catalog', () => {
    const result = catalogCoverage(
      [[recommendation(1), recommendation(4)], [recommendation(2), recommendation(2)]],
      [1, 2, 3],
    );

    expect(result.value).toBeCloseTo(2 / 3);
    expect(catalogCoverage([[recommendation(4)]], [1, 2]).value).toBe(0);
    expect(catalogCoverage([], []).defined).toBe(false);
  });

  it('calculates zero diversity for identical movies', () => {
    const movies: EvaluationCatalogMovie[] = [
      { movieId: 1, genres: ['Drama'], keywords: ['family'] },
      { movieId: 2, genres: ['Drama'], keywords: ['family'] },
    ];

    expect(intraListDiversity([recommendation(1), recommendation(2)], movies).value).toBe(0);
  });

  it('calculates maximum diversity for completely different movies', () => {
    const movies: EvaluationCatalogMovie[] = [
      { movieId: 1, genres: ['Drama'], keywords: ['family'] },
      { movieId: 2, genres: ['Horror'], keywords: ['vampire'] },
    ];

    expect(intraListDiversity([recommendation(1), recommendation(2)], movies).value).toBe(1);
  });

  it('ignores missing metadata dimensions without inventing similarity', () => {
    const movies: EvaluationCatalogMovie[] = [
      { movieId: 1, genres: [], keywords: ['space'] },
      { movieId: 2, genres: ['Drama'], keywords: ['space'] },
      { movieId: 3, genres: [], keywords: [] },
    ];

    expect(intraListDiversity([recommendation(1), recommendation(2)], movies).value).toBe(0);
    expect(intraListDiversity([recommendation(1), recommendation(3)], movies).value).toBe(0);
  });

  it('returns undefined for a single item or no usable catalog metadata', () => {
    const movie: EvaluationCatalogMovie = { movieId: 1, genres: ['Drama'], keywords: [] };
    expect(intraListDiversity([recommendation(1)], [movie]).defined).toBe(false);
    expect(intraListDiversity([recommendation(1), recommendation(2)], [movie]).defined).toBe(false);
  });

  it('deduplicates recommendations and remains deterministic across repeated calculations', () => {
    const recommendations = [recommendation(1), recommendation(2), recommendation(1)];
    const movies: EvaluationCatalogMovie[] = [
      { movieId: 1, genres: ['Drama'], keywords: ['court'] },
      { movieId: 2, genres: ['Comedy'], keywords: ['family'] },
    ];

    const first = intraListDiversity(recommendations, movies);
    const second = intraListDiversity(recommendations, movies);
    expect(first).toEqual(second);
  });
});
