import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MovieDetails } from '../../data-access/tmdb/tmdb.models';
import { TmdbService } from '../../data-access/tmdb/tmdb.service';
import { WatchlistService } from '../../data-access/watchlist/watchlist.service';
import { RatingService } from '../../data-access/ratings/rating.service';
import { MovieDetailPage } from './movie-detail-page';

describe('MovieDetailPage', () => {
  let fixture: ComponentFixture<MovieDetailPage>;
  const movie: MovieDetails = {
    id: 101,
    title: 'Test Film',
    originalTitle: 'Test Film Original',
    overview: 'A test overview',
    posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
    backdropUrl: 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
    releaseDate: '2025-02-03',
    releaseYear: 2025,
    runtimeMinutes: 125,
    voteAverage: 8.4,
    genres: ['Drama'],
    director: 'Test Director',
    cast: [{ id: 3, name: 'Test Actor', character: 'Lead', profileUrl: null }],
    productionCompanies: ['Test Pictures'],
    keywords: ['arrival'],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MovieDetailPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '101' }) } } },
        { provide: TmdbService, useValue: { getMovieDetails: () => of(movie) } },
        { provide: WatchlistService, useValue: { movies: () => [], contains: () => false, addMovie: () => true, removeMovie: () => true } },
        { provide: RatingService, useValue: { ratings: () => [], ratingFor: () => null, setRating: () => true, removeRating: () => true } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MovieDetailPage);
  });

  it('renders fetched movie details and credits', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Test Film');
    expect(fixture.nativeElement.textContent).toContain('Test Film Original');
    expect(fixture.nativeElement.textContent).toContain('Test Director');
    expect(fixture.nativeElement.textContent).toContain('Test Actor');
    expect(fixture.nativeElement.textContent).toContain('2h 5m');
  });

  it('shows a friendly error for an invalid route ID', async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [MovieDetailPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'not-a-number' }) } } },
        { provide: TmdbService, useValue: { getMovieDetails: () => of(movie) } },
        { provide: WatchlistService, useValue: { movies: () => [], contains: () => false, addMovie: () => true, removeMovie: () => true } },
        { provide: RatingService, useValue: { ratings: () => [], ratingFor: () => null, setRating: () => true, removeRating: () => true } },
      ],
    }).compileComponents();

    const invalidFixture = TestBed.createComponent(MovieDetailPage);
    invalidFixture.detectChanges();

    expect(invalidFixture.nativeElement.textContent).toContain('The movie ID is not valid');
  });
});
