import { TestBed } from '@angular/core/testing';
import { CsvParserService } from './csv-parser.service';

describe('CsvParserService', () => {
  let parser: CsvParserService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [CsvParserService] });
    parser = TestBed.inject(CsvParserService);
  });

  it('parses quoted commas and escaped quotation marks', () => {
    const result = parser.parse('Name,Year\n"A Film, Part II",2020\n"He said ""Hello""",2021');

    expect(result.records.map((record) => record.title)).toEqual(['A Film, Part II', 'He said "Hello"']);
  });

  it('detects Letterboxd columns and reports malformed rows', () => {
    const result = parser.parse('Name,Year,Letterboxd URI\r\nArrival,2016,https://letterboxd.com/film/arrival/\r\n,2020,');

    expect(result.format).toBe('letterboxd');
    expect(result.records[0]).toEqual({ rowNumber: 2, title: 'Arrival', releaseYear: 2016, rating: null, source: 'letterboxd' });
    expect(result.invalidRows[0].message).toContain('title');
  });

  it('detects IMDb columns and keeps malformed years visible as invalid', () => {
    const result = parser.parse('Const,Your Rating,Title,Year\ntt123,8,Example,not-a-year');

    expect(result.format).toBe('imdb');
    expect(result.records[0].releaseYear).toBeNull();
    expect(result.invalidRows[0].message).toContain('year');
  });
  it('converts Letterboxd half-star ratings and reads IMDb ratings on a ten-point scale', () => {
    const letterboxd = parser.parse('Name,Year,Letterboxd URI,Rating\nArrival,2016,https://letterboxd.com/film/arrival/,4.5');
    const imdb = parser.parse('Const,Your Rating,Title,Year\ntt123,8,Example,2021');

    expect(letterboxd.records[0].rating).toBe(9);
    expect(imdb.records[0].rating).toBe(8);
    expect(letterboxd.invalidRows).toEqual([]);
    expect(imdb.invalidRows).toEqual([]);
  });

});
