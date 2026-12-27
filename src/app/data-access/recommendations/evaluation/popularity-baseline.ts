import { MovieDetails } from '../../tmdb/tmdb.models';

/**
 * Ranks an explicit candidate pool without using user data. The score is a
 * Bayesian-style quality estimate with a small log-popularity component:
 *
 *   0.85 * ((v / (v + 250)) * R + (250 / (v + 250)) * C)
 *   + 0.15 * log(1 + popularity) / max(log(1 + popularity))
 *
 * R is TMDB voteAverage divided by 10, v is voteCount, and C is the mean
 * candidate quality. Missing vote counts use v = 0; missing popularity uses
 * zero. The candidate pool's mean and maximum are calculated once per call,
 * keeping the result deterministic and preventing a low-vote movie with a
 * perfect average from dominating. Excluded IDs are removed before ranking.
 */
export function rankByPopularity(
  candidates: readonly MovieDetails[],
  excludedMovieIds: ReadonlySet<number> = new Set<number>(),
): readonly MovieDetails[] {
  const uniqueCandidates = uniqueValidCandidates(candidates).filter((movie) => !excludedMovieIds.has(movie.id));
  if (!uniqueCandidates.length) return [];

  const qualities = uniqueCandidates.map((movie) => clamp(movie.voteAverage / 10, 0, 1));
  const catalogMean = qualities.reduce((sum, quality) => sum + quality, 0) / qualities.length;
  const popularityValues = uniqueCandidates.map((movie) => Math.log1p(Math.max(0, movie.popularity ?? 0)));
  const maximumPopularity = Math.max(...popularityValues, 0);

  return uniqueCandidates
    .map((movie, index) => {
      const voteCount = Math.max(0, movie.voteCount ?? 0);
      const confidence = voteCount / (voteCount + 250);
      const quality = qualities[index];
      const bayesianQuality = confidence * quality + (1 - confidence) * catalogMean;
      const popularitySignal = maximumPopularity ? popularityValues[index] / maximumPopularity : 0;
      return { movie, score: 0.85 * bayesianQuality + 0.15 * popularitySignal };
    })
    .sort((first, second) => second.score - first.score || first.movie.id - second.movie.id)
    .map((entry) => entry.movie);
}

function uniqueValidCandidates(candidates: readonly MovieDetails[]): MovieDetails[] {
  const ids = new Set<number>();
  return candidates.filter((movie) => {
    if (!Number.isInteger(movie.id) || movie.id <= 0 || ids.has(movie.id)) return false;
    ids.add(movie.id);
    return true;
  });
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : minimum;
}
