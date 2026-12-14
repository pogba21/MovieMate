import { TestBed } from '@angular/core/testing';
import { WatchedHistoryService } from './watched-history.service';
import { WatchedMovie } from './watched-history.models';

describe('WatchedHistoryService', () => {
  const movie: WatchedMovie = { id: 42, title: 'Seen Film', posterPath: '/poster.jpg', releaseYear: 2022, rating: 8 };

  beforeEach(() => localStorage.clear());

  it('persists valid movies and prevents duplicate IDs', () => {
    TestBed.configureTestingModule({ providers: [WatchedHistoryService] });
    const service = TestBed.inject(WatchedHistoryService);

    expect(service.addMovie(movie)).toBe(true);
    expect(service.addMovie(movie)).toBe(false);
    expect(JSON.parse(localStorage.getItem('moviemate.watched-history.v1') ?? 'null')).toEqual([movie]);
  });

  it('ignores corrupted or invalid storage safely', () => {
    localStorage.setItem('moviemate.watched-history.v1', '{broken');
    TestBed.configureTestingModule({ providers: [WatchedHistoryService] });
    expect(TestBed.inject(WatchedHistoryService).movies()).toEqual([]);
  });
});
