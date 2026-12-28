import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SupabaseAuthService } from './data-access/supabase/supabase-auth.service';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(SupabaseAuthService);
  protected readonly user = this.auth.user;
  protected readonly navigationItems = signal([
    { label: 'Discover', path: '/discover' },
    { label: 'Watchlist', path: '/watchlist' },
    { label: 'Import history', path: '/import-history' },
    { label: 'Recommendations', path: '/recommendations' },
  ]);
}
