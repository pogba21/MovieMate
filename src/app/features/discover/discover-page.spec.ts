import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Movie } from '../../data-access/tmdb/tmdb.models';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { DiscoverPage } from './discover-page';

describe('DiscoverPage', () => {
  let fixture: ComponentFixture<DiscoverPage>;
  const movie: Movie = {
    id: 101, title: 'Test Film', overview: 'A test overview',
    posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
    releaseYear: 2025, voteAverage: 8.4,
  };
  const page = { results: [movie], page: 1, totalPages: 1, totalResults: 1 };
  const tmdb: any = {
    getPopularMovies: () => of([movie]),
    getPopularMoviesPage: () => of([movie]),
    getCategoryMovies: () => of([movie]),
    discoverMovies: () => of([movie]),
    searchMovies: () => of([movie]),
    getCategoryMoviePage: () => of(page),
    discoverMoviePage: () => of(page),
    searchMoviePage: () => of(page),
  };

  beforeEach(async () => {
    tmdb.getCategoryMoviePage = () => of(page);
    await TestBed.configureTestingModule({
      imports: [DiscoverPage],
      providers: [provideRouter([]), { provide: TmdbService, useValue: tmdb }],
    }).compileComponents();
    fixture = TestBed.createComponent(DiscoverPage);
  });

  it('renders category browsing, genre filters, search and TMDB attribution', () => {
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(fixture.nativeElement.querySelector('#movie-search')).toBeTruthy();
    expect(text).toContain('Popular');
    expect(text).toContain('Top Rated');
    expect(text).toContain('Now Playing');
    expect(text).toContain('Upcoming');
    expect(text).toContain('Explore by genre');
    expect(text).toContain('This product uses the TMDB API but is not endorsed or certified by TMDB.');
  });

  it('renders movies returned by the service after the initial debounce', async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 400));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Test Film');
    expect(fixture.nativeElement.textContent).toContain('2025');
  });

  it('appends the next page and updates the visible result count', async () => {
    const secondMovie: Movie = { ...movie, id: 102, title: 'Second Film' };
    const requestedPages: number[] = [];
    tmdb.getCategoryMoviePage = (_category: string, requestedPage: number) => {
      requestedPages.push(requestedPage);
      return of({
      results: requestedPage === 1 ? [movie] : [secondMovie],
      page: requestedPage,
      totalPages: 2,
      totalResults: 21,
      });
    };
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Showing 1 of 21 available titles');
    const loadMore = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => (button.textContent ?? '').includes('Load 20 more movies')) as HTMLButtonElement;
    loadMore.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Second Film');
    expect(fixture.nativeElement.textContent).toContain('Showing 2 of 21 available titles');
    expect(requestedPages).toEqual([1, 2]);
  });

  it('stops pagination when TMDB reports that the first page is the last page', async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    fixture.detectChanges();

    const loadMore = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((button) => (button.textContent ?? '').includes('End of results')) as HTMLButtonElement;

    expect(loadMore).toBeTruthy();
    expect(loadMore.disabled).toBe(true);
  });

  it('loads a genre when a genre chip is selected', async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    fixture.detectChanges();
    const actionChip = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find((button) => (button.textContent ?? '').trim() === 'Action') as HTMLButtonElement;
    actionChip.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Action movies');
  });
});
