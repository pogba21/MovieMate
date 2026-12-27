export type ImportedFileFormat = 'letterboxd' | 'imdb' | 'unknown';

export interface ImportedMovieRecord {
  readonly rowNumber: number;
  readonly title: string;
  readonly releaseYear: number | null;
  readonly rating?: number | null;
  readonly source: ImportedFileFormat;
}

export interface InvalidCsvRow {
  readonly rowNumber: number;
  readonly message: string;
  readonly raw: string;
}

export interface CsvParseResult {
  readonly format: ImportedFileFormat;
  readonly records: readonly ImportedMovieRecord[];
  readonly invalidRows: readonly InvalidCsvRow[];
}
