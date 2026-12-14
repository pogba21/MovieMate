import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly navigationItems = signal([
    { label: 'Discover', path: '/discover' },
    { label: 'Watchlist', path: '/watchlist' },
    { label: 'Import history', path: '/import-history' },
    { label: 'Recommendations', path: '/recommendations' },
  ]);
}
