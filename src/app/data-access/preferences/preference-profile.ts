import { MovieRating } from '../ratings/rating.models';

export interface PreferenceWeight {
  readonly name: string;
  readonly weight: number;
}

export interface PreferenceDimension {
  readonly positive: readonly PreferenceWeight[];
  readonly negative: readonly PreferenceWeight[];
}

export interface PreferenceProfile {
  readonly ratedMovieCount: number;
  readonly isReliable: boolean;
  readonly genres: PreferenceDimension;
  readonly keywords: PreferenceDimension;
  readonly directors: PreferenceDimension;
  readonly actors: PreferenceDimension;
  readonly releasePeriods: PreferenceDimension;
}

const minimumReliableRatings = 3;

export function buildPreferenceProfile(ratings: readonly MovieRating[]): PreferenceProfile {
  return {
    ratedMovieCount: ratings.length,
    isReliable: ratings.length >= minimumReliableRatings,
    genres: buildDimension(ratings, (rating) => rating.genres),
    keywords: buildDimension(ratings, (rating) => rating.keywords),
    directors: buildDimension(ratings, (rating) => rating.directors),
    actors: buildDimension(ratings, (rating) => rating.actors),
    releasePeriods: buildDimension(ratings, (rating) => rating.releaseYear === null ? [] : [`${Math.floor(rating.releaseYear / 10) * 10}s`]),
  };
}

function buildDimension(ratings: readonly MovieRating[], valuesFor: (rating: MovieRating) => readonly string[]): PreferenceDimension {
  const rawWeights = new Map<string, number>();

  for (const rating of ratings) {
    const influence = (rating.rating - 5) / 5;
    if (influence === 0) continue;

    const values = uniqueNonEmpty(valuesFor(rating));
    if (!values.length) continue;
    const contribution = influence / values.length;
    for (const value of values) {
      rawWeights.set(value, (rawWeights.get(value) ?? 0) + contribution);
    }
  }

  const totalAbsoluteWeight = [...rawWeights.values()].reduce((sum, weight) => sum + Math.abs(weight), 0);
  if (!totalAbsoluteWeight) return { positive: [], negative: [] };

  const positive: PreferenceWeight[] = [];
  const negative: PreferenceWeight[] = [];
  for (const [name, weight] of rawWeights) {
    const normalizedWeight = Math.abs(weight) / totalAbsoluteWeight;
    if (weight > 0) positive.push({ name, weight: normalizedWeight });
    if (weight < 0) negative.push({ name, weight: normalizedWeight });
  }

  return {
    positive: positive.sort(byWeight),
    negative: negative.sort(byWeight),
  };
}

function uniqueNonEmpty(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.map((value) => value.trim()).filter((value) => {
    const key = value.toLocaleLowerCase();
    if (!value || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function byWeight(first: PreferenceWeight, second: PreferenceWeight): number {
  return second.weight - first.weight || first.name.localeCompare(second.name);
}
