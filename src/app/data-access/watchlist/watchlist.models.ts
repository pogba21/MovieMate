export interface WatchlistMovie {
  readonly id: number;
  readonly title: string;
  readonly posterPath: string | null;
  readonly releaseDate: string | null;
  readonly rating: number;
}

export interface WatchlistImportSuccess {
  readonly importedCount: number;
  readonly totalCount: number;
}

export interface WatchlistImportFailure {
  readonly importedCount: 0;
  readonly message: string;
}

export type WatchlistImportResult = WatchlistImportSuccess | WatchlistImportFailure;
