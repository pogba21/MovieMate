import { MovieDetails } from '../tmdb/tmdb.models';

export interface MovieRating {
  readonly movieId: number;
  readonly title: string;
  readonly rating: number;
  readonly genres: readonly string[];
  readonly keywords: readonly string[];
  readonly directors: readonly string[];
  readonly actors: readonly string[];
  readonly releaseYear: number | null;
  readonly tmdbAverage: number;
}

export interface RatingMetadata {
  readonly genres: readonly string[];
  readonly keywords: readonly string[];
  readonly directors: readonly string[];
  readonly actors: readonly string[];
  readonly releaseYear: number | null;
  readonly tmdbAverage: number;
}

export function metadataFromMovieDetails(movie: MovieDetails): RatingMetadata {
  return {
    genres: movie.genres,
    keywords: movie.keywords,
    directors: movie.director ? [movie.director] : [],
    actors: movie.cast.map((actor) => actor.name),
    releaseYear: movie.releaseYear,
    tmdbAverage: movie.voteAverage,
  };
}
