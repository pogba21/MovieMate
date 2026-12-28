import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'discover' },
  { path: 'discover', loadComponent: () => import('./features/discover/discover-page').then((m) => m.DiscoverPage) },
  { path: 'watchlist', loadComponent: () => import('./features/watchlist/watchlist-page').then((m) => m.WatchlistPage) },
  { path: 'import-history', loadComponent: () => import('./features/import-history/import-history-page').then((m) => m.ImportHistoryPage) },
  { path: 'recommendations', loadComponent: () => import('./features/recommendations/recommendations-page').then((m) => m.RecommendationsPage) },
  { path: 'auth', loadComponent: () => import('./features/auth/auth-page').then((m) => m.AuthPage) },
  { path: 'movie/:id', loadComponent: () => import('./features/movie-detail/movie-detail-page').then((m) => m.MovieDetailPage) },
  { path: '**', loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage) },
];
