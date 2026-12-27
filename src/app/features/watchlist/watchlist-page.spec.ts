import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WatchlistService } from '../../data-access/watchlist/watchlist.service';
import { UserDataBackupService } from '../../data-access/backup/user-data-backup.service';
import { WatchlistPage } from './watchlist-page';

describe('WatchlistPage', () => {
  let fixture: ComponentFixture<WatchlistPage>;
  const service = {
    movies: () => [],
    removeMovie: () => true,
  };
  const backup = {
    exportJson: () => '{"format":"moviemate-backup","version":1}',
    importJson: () => ({ success: true as const, imported: { watchlist: 0, watchedHistory: 0, ratings: 0 } }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WatchlistPage],
      providers: [
        provideRouter([]),
        { provide: WatchlistService, useValue: service },
        { provide: UserDataBackupService, useValue: backup },
      ],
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

    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Export all data');
    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeTruthy();
  });
});
