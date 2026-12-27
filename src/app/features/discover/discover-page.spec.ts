import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Movie } from '../../data-access/tmdb/tmdb.models';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { DiscoverPage } from './discover-page';

describe('DiscoverPage', () => {
  let fixture: ComponentFixture<DiscoverPage>;
  const movie: Movie = {
    id: 101,
    title: 'Test Film',
    overview: 'A test overview',
    posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
    releaseYear: 2025,
    voteAverage: 8.4,
  };
  const tmdb = {
    getPopularMovies: () => of([movie]),
    getPopularMoviesPage: () => of([movie]),
    searchMovies: () => of([movie]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DiscoverPage],
      providers: [provideRouter([]), { provide: TmdbService, useValue: tmdb }],
    }).compileComponents();
    fixture = TestBed.createComponent(DiscoverPage);
  });

  it('renders the search control and TMDB attribution', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#movie-search')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('This product uses the TMDB API but is not endorsed or certified by TMDB.');
  });

  it('renders movies returned by the service after the initial debounce', async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 400));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Test Film');
    expect(fixture.nativeElement.textContent).toContain('2025');
  });
});
