import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WatchlistService } from '../../data-access/watchlist/watchlist.service';
import { WatchlistPage } from './watchlist-page';

describe('WatchlistPage', () => {
  let fixture: ComponentFixture<WatchlistPage>;
  const service = {
    movies: () => [],
    removeMovie: () => true,
    exportJson: () => '[]',
    importJson: () => ({ importedCount: 0, totalCount: 0 }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WatchlistPage],
      providers: [provideRouter([]), { provide: WatchlistService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(WatchlistPage);
  });

  it('shows a useful empty state when no movies are saved', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Your watchlist is empty');
    expect(fixture.nativeElement.textContent).toContain('Explore movies');
  });

  it('exposes import and export controls', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Export JSON');
    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeTruthy();
  });
});
