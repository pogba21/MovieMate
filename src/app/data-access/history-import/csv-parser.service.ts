import { Injectable } from '@angular/core';
import { CsvParseResult, ImportedFileFormat, ImportedMovieRecord, InvalidCsvRow } from './csv.models';

interface CsvRow {
  readonly values: readonly string[];
  readonly raw: string;
  readonly rowNumber: number;
}

@Injectable({ providedIn: 'root' })
export class CsvParserService {
  parse(text: string): CsvParseResult {
    const rows = this.readRows(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
    if (!rows.length) {
      return { format: 'unknown', records: [], invalidRows: [] };
    }

    const headers = rows[0].values.map((header) => this.normalizeHeader(header));
    const titleIndex = this.findTitleIndex(headers);
    const yearIndex = headers.indexOf('year');
    const ratingIndex = headers.findIndex((header) => header === 'yourrating' || header === 'rating');
    const format = this.detectFormat(headers);
    const invalidRows: InvalidCsvRow[] = [];
    const records: ImportedMovieRecord[] = [];

    if (titleIndex === -1) {
      return {
        format,
        records: [],
        invalidRows: [{ rowNumber: 1, message: 'No supported movie title column was found.', raw: rows[0].raw }],
      };
    }

    for (const row of rows.slice(1)) {
      const title = row.values[titleIndex]?.trim() ?? '';
      if (!title) {
        invalidRows.push({ rowNumber: row.rowNumber, message: 'Movie title is missing.', raw: row.raw });
        continue;
      }

      const yearValue = yearIndex === -1 ? '' : row.values[yearIndex]?.trim() ?? '';
      const parsedYear = yearValue ? Number(yearValue.slice(0, 4)) : NaN;
      const validYear = Number.isInteger(parsedYear) && parsedYear >= 1800 && parsedYear <= 2100;
      if (yearValue && !validYear) {
        invalidRows.push({ rowNumber: row.rowNumber, message: 'Release year is malformed; it was ignored.', raw: row.raw });
      }

      const rawRating = ratingIndex === -1 ? '' : row.values[ratingIndex]?.trim() ?? '';
      const parsedRating = rawRating ? Number(rawRating) : NaN;
      let rating: number | null = null;
      if (rawRating) {
        if (format === 'imdb' && Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 10) {
          rating = parsedRating;
        } else if (format === 'letterboxd' && Number.isFinite(parsedRating)
          && parsedRating >= 0.5 && parsedRating <= 5 && Number.isInteger(parsedRating * 2)) {
          rating = parsedRating * 2;
        } else {
          invalidRows.push({ rowNumber: row.rowNumber, message: 'Rating is malformed or unsupported; it was ignored.', raw: row.raw });
        }
      }

      records.push({
        rowNumber: row.rowNumber,
        title,
        releaseYear: validYear ? parsedYear : null,
        rating,
        source: format,
      });
    }

    return { format, records, invalidRows };
  }

  private readRows(text: string): CsvRow[] {
    const rows: CsvRow[] = [];
    let values: string[] = [];
    let value = '';
    let quoted = false;
    let rowNumber = 1;
    let raw = '';

    const finishRow = (): void => {
      if (values.length > 1 || values[0]?.trim()) {
        rows.push({ values: [...values, value], raw: raw.trimEnd(), rowNumber });
      }
      values = [];
      value = '';
      raw = '';
      rowNumber += 1;
    };

    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      raw += character;
      if (character === '"') {
        if (quoted && text[index + 1] === '"') {
          value += '"';
          raw += text[index + 1];
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (character === ',' && !quoted) {
        values.push(value);
        value = '';
      } else if (character === '\n' && !quoted) {
        finishRow();
      } else {
        value += character;
      }
    }

    if (quoted) {
      rows.push({ values: [], raw: text.slice(text.lastIndexOf('\n') + 1), rowNumber });
    } else if (value || values.length) {
      finishRow();
    }
    return rows;
  }

  private normalizeHeader(header: string): string {
    return header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private findTitleIndex(headers: readonly string[]): number {
    return headers.findIndex((header) => header === 'name' || header === 'title' || header === 'movietitle');
  }

  private detectFormat(headers: readonly string[]): ImportedFileFormat {
    if (headers.includes('letterboxduri') || headers.includes('watcheddate')) {
      return 'letterboxd';
    }
    if (headers.includes('const') || headers.includes('tconst') || headers.includes('yourrating')) {
      return 'imdb';
    }
    return 'unknown';
  }
}
