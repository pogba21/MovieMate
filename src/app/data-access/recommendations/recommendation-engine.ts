import { MovieDetails } from '../tmdb/tmdb.models';
import { PreferenceDimension, PreferenceProfile } from '../preferences/preference-profile';

export interface RecommendationWeights {
  readonly genres: number;
  readonly keywords: number;
  readonly directors: number;
  readonly actors: number;
  readonly releasePeriods: number;
  readonly quality: number;
}

export interface RecommendationBreakdown {
  readonly factor: keyof RecommendationWeights;
  readonly contribution: number;
  readonly positiveMatches: readonly string[];
  readonly negativeMatches: readonly string[];
}

export interface ScoredRecommendation {
  readonly movie: MovieDetails;
  readonly score: number;
  readonly personalized: boolean;
  readonly explanation: string;
  readonly breakdown: readonly RecommendationBreakdown[];
}

export interface RecommendationOptions {
  readonly maxResults?: number;
  readonly weights?: Partial<RecommendationWeights>;
}

export const defaultRecommendationWeights: RecommendationWeights = {
  genres: 0.28,
  keywords: 0.22,
  directors: 0.18,
  actors: 0.18,
  releasePeriods: 0.08,
  quality: 0.06,
};

export function buildRecommendations(
  candidates: readonly MovieDetails[],
  profile: PreferenceProfile,
  excludedMovieIds: ReadonlySet<number>,
  options: RecommendationOptions = {},
): readonly ScoredRecommendation[] {
  const maxResults = options.maxResults ?? 8;
  const weights = { ...defaultRecommendationWeights, ...options.weights };
  const uniqueCandidates = uniqueById(candidates).filter((candidate) => !excludedMovieIds.has(candidate.id));

  if (!profile.isReliable) {
    return selectDiverse(uniqueCandidates.map((movie) => createFallbackRecommendation(movie)), maxResults);
  }

  const scored = uniqueCandidates
    .map((movie) => scoreMovie(movie, profile, weights))
    .sort(compareRecommendations);
  return selectDiverse(scored, maxResults);
}

function scoreMovie(movie: MovieDetails, profile: PreferenceProfile, weights: RecommendationWeights): ScoredRecommendation {
  const factors: RecommendationBreakdown[] = [
    dimensionBreakdown('genres', movie.genres, profile.genres, weights.genres),
    dimensionBreakdown('keywords', movie.keywords, profile.keywords, weights.keywords),
    dimensionBreakdown('directors', movie.director ? [movie.director] : [], profile.directors, weights.directors),
    dimensionBreakdown('actors', movie.cast.map((actor) => actor.name), profile.actors, weights.actors),
    dimensionBreakdown('releasePeriods', movie.releaseYear === null ? [] : [`${Math.floor(movie.releaseYear / 10) * 10}s`], profile.releasePeriods, weights.releasePeriods),
  ].filter((factor) => hasPreferenceForFactor(factor.factor, profile));

  const quality = qualityBreakdown(movie, weights.quality);
  if (quality) factors.push(quality);

  const totalAvailableWeight = factors.reduce((sum, factor) => sum + weights[factor.factor], 0);
  const score = totalAvailableWeight
    ? factors.reduce((sum, factor) => sum + factor.contribution, 0) / totalAvailableWeight * 100
    : 0;

  return {
    movie,
    score,
    personalized: true,
    explanation: explain(factors),
    breakdown: factors,
  };
}

function dimensionBreakdown(
  factor: keyof RecommendationWeights,
  values: readonly string[],
  dimension: PreferenceDimension,
  weight: number,
): RecommendationBreakdown {
  const candidateValues = new Set(values.map(normalize));
  const positiveMatches = dimension.positive.filter((item) => candidateValues.has(normalize(item.name)));
  const negativeMatches = dimension.negative.filter((item) => candidateValues.has(normalize(item.name)));
  const positive = Math.min(1, positiveMatches.reduce((sum, item) => sum + item.weight, 0));
  const negative = Math.min(1, negativeMatches.reduce((sum, item) => sum + item.weight, 0));

  return {
    factor,
    contribution: (positive - negative) * weight,
    positiveMatches: positiveMatches.map((item) => item.name),
    negativeMatches: negativeMatches.map((item) => item.name),
  };
}

function qualityBreakdown(movie: MovieDetails, weight: number): RecommendationBreakdown | null {
  if (!Number.isFinite(movie.voteAverage)) return null;
  const confidence = movie.voteCount === undefined ? 0.5 : Math.min(1, Math.log10(movie.voteCount + 1) / 4);
  return { factor: 'quality', contribution: (movie.voteAverage / 10) * confidence * weight, positiveMatches: [], negativeMatches: [] };
}

function createFallbackRecommendation(movie: MovieDetails): ScoredRecommendation {
  const confidence = movie.voteCount === undefined ? 0.5 : Math.min(1, Math.log10(movie.voteCount + 1) / 4);
  const score = (movie.voteAverage / 10) * confidence * 100;
  const breakdown: RecommendationBreakdown = { factor: 'quality', contribution: score / 100, positiveMatches: [], negativeMatches: [] };
  return {
    movie,
    score,
    personalized: false,
    explanation: 'Popular fallback based on TMDB quality signals. Rate more movies to personalize this list.',
    breakdown: [breakdown],
  };
}

function selectDiverse(recommendations: readonly ScoredRecommendation[], maxResults: number): readonly ScoredRecommendation[] {
  const remaining = [...recommendations];
  const selected: ScoredRecommendation[] = [];

  while (remaining.length && selected.length < maxResults) {
    let bestIndex = 0;
    let bestAdjustedScore = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const candidate = remaining[index];
      const adjustedScore = candidate.score - diversityPenalty(candidate.movie, selected);
      if (adjustedScore > bestAdjustedScore || (adjustedScore === bestAdjustedScore && compareRecommendations(candidate, remaining[bestIndex]) < 0)) {
        bestIndex = index;
        bestAdjustedScore = adjustedScore;
      }
    }
    selected.push(remaining[bestIndex]);
    remaining.splice(bestIndex, 1);
  }

  return selected;
}

function diversityPenalty(movie: MovieDetails, selected: readonly ScoredRecommendation[]): number {
  const director = normalize(movie.director ?? '');
  const genres = new Set(movie.genres.map(normalize));
  const franchise = franchiseKey(movie.title);
  return selected.reduce((penalty, item) => {
    const sameDirector = director && director === normalize(item.movie.director ?? '') ? 8 : 0;
    const sharedGenres = item.movie.genres.map(normalize).filter((genre) => genres.has(genre)).length * 1.5;
    const sameFranchise = franchise && franchise === franchiseKey(item.movie.title) ? 5 : 0;
    return penalty + sameDirector + sharedGenres + sameFranchise;
  }, 0);
}

function explain(breakdown: readonly RecommendationBreakdown[]): string {
  const reasons = breakdown
    .filter((factor) => factor.factor !== 'quality' && (factor.positiveMatches.length || factor.negativeMatches.length))
    .sort((first, second) => Math.abs(second.contribution) - Math.abs(first.contribution))
    .slice(0, 2)
    .map((factor) => {
      const label = factor.factor === 'releasePeriods' ? 'release period' : factor.factor.slice(0, -1);
      if (factor.contribution < 0 && factor.negativeMatches.length) return `Contains ${label} signals you tend to rate negatively: ${factor.negativeMatches.slice(0, 2).join(', ')}.`;
      return `Matches ${label} signals from movies you rate highly: ${factor.positiveMatches.slice(0, 2).join(', ')}.`;
    });

  return reasons.length ? reasons.join(' ') : 'Matches the available preference profile signals.';
}

function hasPreferenceForFactor(factor: keyof RecommendationWeights, profile: PreferenceProfile): boolean {
  if (factor === 'genres') return profile.genres.positive.length > 0 || profile.genres.negative.length > 0;
  if (factor === 'keywords') return profile.keywords.positive.length > 0 || profile.keywords.negative.length > 0;
  if (factor === 'directors') return profile.directors.positive.length > 0 || profile.directors.negative.length > 0;
  if (factor === 'actors') return profile.actors.positive.length > 0 || profile.actors.negative.length > 0;
  if (factor === 'releasePeriods') return profile.releasePeriods.positive.length > 0 || profile.releasePeriods.negative.length > 0;
  return false;
}

function uniqueById(candidates: readonly MovieDetails[]): MovieDetails[] {
  const ids = new Set<number>();
  return candidates.filter((candidate) => {
    if (ids.has(candidate.id)) return false;
    ids.add(candidate.id);
    return true;
  });
}

function compareRecommendations(first: ScoredRecommendation, second: ScoredRecommendation): number {
  return second.score - first.score || first.movie.title.localeCompare(second.movie.title) || first.movie.id - second.movie.id;
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function franchiseKey(title: string): string {
  const franchisePrefix = title.split(/[:(]/)[0];
  return franchisePrefix.length < title.length ? normalize(franchisePrefix) : '';
}
