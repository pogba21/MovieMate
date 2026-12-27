export type EvaluationDatasetType = 'synthetic' | 'real';

export type EvaluationMetricName =
  | 'precision@k'
  | 'recall@k'
  | 'ndcg@k'
  | 'catalog-coverage'
  | 'intra-list-diversity';

export type EvaluationAlgorithm = 'personalized' | 'popularity';
export type EvaluationFoldStatus = 'evaluated' | 'cold-start' | 'candidate-retrieval-failure';

/** A recommendation result with an optional graded relevance label for offline evaluation. */
export interface EvaluationRecommendation {
  readonly movieId: number;
  readonly relevance?: number;
}

/** The offline metadata needed to compare recommendation-list content. */
export interface EvaluationCatalogMovie {
  readonly movieId: number;
  readonly genres: readonly string[];
  readonly keywords: readonly string[];
}

/** A metric value. Undefined values represent metrics that cannot be calculated. */
export interface MetricResult {
  readonly metric: EvaluationMetricName;
  readonly value: number | undefined;
  readonly k: number | null;
  readonly defined: boolean;
}

export interface EvaluationDatasetMetadata {
  readonly datasetId: string;
  readonly datasetType: EvaluationDatasetType;
  readonly ratingCount: number;
  readonly candidateCatalogSize: number;
  readonly relevanceThreshold: number;
  readonly evaluationVersion: string;
}

export interface EvaluationReport {
  readonly metadata: EvaluationDatasetMetadata;
  readonly metrics: readonly MetricResult[];
}

export interface OfflineEvaluationDataset {
  readonly metadata: EvaluationDatasetMetadata;
  readonly ratings: readonly import('../../ratings/rating.models').MovieRating[];
  readonly watchedMovieIds: readonly number[];
  readonly candidateMovies: readonly import('../../tmdb/tmdb.models').MovieDetails[];
}

export interface EvaluationFoldResult {
  readonly heldOutMovieId: number;
  readonly heldOutRating: number;
  readonly trainingRatingCount: number;
  readonly status: EvaluationFoldStatus;
  readonly coldStart: boolean;
  readonly candidateRetrievalSuccess: boolean;
  readonly personalizedRank: number | null;
  readonly popularityRank: number | null;
  readonly personalizedMetrics: readonly MetricResult[];
  readonly popularityMetrics: readonly MetricResult[];
}

export interface EvaluationAlgorithmSummary {
  readonly algorithm: EvaluationAlgorithm;
  readonly metrics: readonly MetricResult[];
  readonly evaluatedFoldCount: number;
}

export interface OfflineEvaluationAggregate {
  readonly foldCount: number;
  readonly candidateRetrievalSuccessCount: number;
  readonly candidateRetrievalFailureCount: number;
  readonly coldStartFoldCount: number;
  readonly personalized: EvaluationAlgorithmSummary;
  readonly popularity: EvaluationAlgorithmSummary;
}

export interface OfflineEvaluationReport extends EvaluationReport {
  readonly folds: readonly EvaluationFoldResult[];
  readonly aggregate: OfflineEvaluationAggregate;
}
