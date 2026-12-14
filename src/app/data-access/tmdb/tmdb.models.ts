export interface TmdbLocalConfig {
  readonly readAccessToken: string;
}

export interface TmdbMovieResult {
  readonly id: number;
  readonly title: string;
  readonly overview: string;
  readonly poster_path: string | null;
  readonly release_date: string;
  readonly vote_average: number;
  readonly vote_count?: number;
  readonly popularity?: number;
  readonly genre_ids?: readonly number[];
}

export interface TmdbMoviePageResponse {
  readonly page: number;
  readonly total_pages: number;
  readonly total_results: number;
  readonly results: readonly TmdbMovieResult[];
}

export interface TmdbGenre {
  readonly id: number;
  readonly name: string;
}

export interface TmdbProductionCompany {
  readonly id: number;
  readonly name: string;
}

export interface TmdbCastMember {
  readonly id: number;
  readonly name: string;
  readonly character: string;
  readonly profile_path: string | null;
  readonly order: number;
}

export interface TmdbCrewMember {
  readonly id: number;
  readonly name: string;
  readonly job: string;
  readonly department: string;
}

export interface TmdbCreditsResponse {
  readonly cast: readonly TmdbCastMember[];
  readonly crew: readonly TmdbCrewMember[];
}

export interface TmdbMovieDetailsResponse {
  readonly id: number;
  readonly title: string;
  readonly original_title: string;
  readonly overview: string;
  readonly poster_path: string | null;
  readonly backdrop_path: string | null;
  readonly release_date: string;
  readonly runtime: number | null;
  readonly vote_average: number;
  readonly vote_count?: number;
  readonly popularity?: number;
  readonly genres: readonly TmdbGenre[];
  readonly production_companies: readonly TmdbProductionCompany[];
  readonly credits: TmdbCreditsResponse;
  readonly keywords?: TmdbKeywordsResponse;
}

export interface TmdbKeyword {
  readonly id: number;
  readonly name: string;
}

export interface TmdbKeywordsResponse {
  readonly keywords: readonly TmdbKeyword[];
}

export interface Movie {
  readonly id: number;
  readonly title: string;
  readonly overview: string;
  readonly posterUrl: string | null;
  readonly releaseYear: number | null;
  readonly voteAverage: number;
  readonly voteCount?: number;
  readonly popularity?: number;
}

export interface MovieCastMember {
  readonly id: number;
  readonly name: string;
  readonly character: string;
  readonly profileUrl: string | null;
}

export interface MovieDetails extends Movie {
  readonly originalTitle: string | null;
  readonly backdropUrl: string | null;
  readonly releaseDate: string | null;
  readonly runtimeMinutes: number | null;
  readonly genres: readonly string[];
  readonly director: string | null;
  readonly cast: readonly MovieCastMember[];
  readonly productionCompanies: readonly string[];
  readonly keywords: readonly string[];
}
