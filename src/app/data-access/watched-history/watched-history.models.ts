export interface WatchedMovie {
  readonly id: number;
  readonly title: string;
  readonly posterPath: string | null;
  readonly releaseYear: number | null;
  readonly rating: number;
}
