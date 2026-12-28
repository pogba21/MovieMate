import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class RouterHost {}

describe('MovieMate application foundation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes)] }).compileComponents();
  });

  it('creates the application shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.brand')?.textContent).toContain('MovieMate');
  });

  it('renders the primary navigation links', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('nav a')) as HTMLAnchorElement[];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Discover', 'Watchlist', 'Import history', 'Recommendations', 'Sign in']);
  });

  it('navigates to the parameterized movie route', async () => {
    TestBed.createComponent(RouterHost);
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    await router.navigateByUrl('/movie/42');
    expect(location.path()).toBe('/movie/42');
  });

  it('redirects the root route to discover', async () => {
    TestBed.createComponent(RouterHost);
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    await router.navigateByUrl('/');
    expect(location.path()).toBe('/discover');
  });

  it('uses the 404 page for an unknown route', async () => {
    const fixture = TestBed.createComponent(RouterHost);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/not-a-real-route');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('This scene is missing.');
  });
});
