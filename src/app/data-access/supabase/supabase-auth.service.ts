import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, map, tap, throwError } from 'rxjs';
import { SUPABASE_AUTH_STORAGE_KEY, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabase.config';

export interface SupabaseUser {
  readonly id: string;
  readonly email?: string;
}

export interface SupabaseSession {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_at?: number;
  readonly user: SupabaseUser;
}

interface AuthResponse {
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly expires_at?: number;
  readonly user?: SupabaseUser;
}

@Injectable({ providedIn: 'root' })
export class SupabaseAuthService {
  private readonly http = inject(HttpClient);
  private readonly sessionState = signal<SupabaseSession | null>(this.readSession());
  readonly session = this.sessionState.asReadonly();
  readonly user = computed(() => this.sessionState()?.user ?? null);
  readonly isAuthenticated = computed(() => this.sessionState() !== null);

  signUp(email: string, password: string): Observable<SupabaseSession | null> {
    return this.http.post<AuthResponse>(
      `${SUPABASE_URL}/auth/v1/signup`,
      { email: email.trim(), password },
      { headers: this.headers() },
    ).pipe(
      map((response) => this.toSession(response)),
      tap((session) => { if (session) this.saveSession(session); }),
      catchError((error: unknown) => this.handleError(error)),
    );
  }

  signIn(email: string, password: string): Observable<SupabaseSession> {
    return this.http.post<AuthResponse>(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      { email: email.trim(), password },
      { headers: this.headers() },
    ).pipe(
      map((response) => {
        const session = this.toSession(response);
        if (!session) throw new Error('Supabase did not return a valid session.');
        return session;
      }),
      tap((session) => this.saveSession(session)),
      catchError((error: unknown) => this.handleError(error)),
    );
  }

  signOut(): Observable<void> {
    const session = this.sessionState();
    if (!session) return new Observable((subscriber) => { subscriber.next(); subscriber.complete(); });

    return this.http.post<void>(
      `${SUPABASE_URL}/auth/v1/logout`,
      {},
      { headers: this.headers().set('Authorization', `Bearer ${session.access_token}`) },
    ).pipe(
      tap(() => this.clearSession()),
      catchError((error: unknown) => {
        this.clearSession();
        return this.handleError(error);
      }),
    );
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    });
  }

  private toSession(response: AuthResponse): SupabaseSession | null {
    if (!response.access_token || !response.refresh_token || !response.user?.id) return null;
    return {
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      expires_at: response.expires_at,
      user: response.user,
    };
  }

  private readSession(): SupabaseSession | null {
    try {
      const raw = localStorage.getItem(SUPABASE_AUTH_STORAGE_KEY);
      if (!raw) return null;
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== 'object') return null;
      const session = value as SupabaseSession;
      return typeof session.access_token === 'string'
        && typeof session.refresh_token === 'string'
        && typeof session.user?.id === 'string'
        ? session
        : null;
    } catch {
      return null;
    }
  }

  private saveSession(session: SupabaseSession): void {
    this.sessionState.set(session);
    try {
      localStorage.setItem(SUPABASE_AUTH_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Keep the in-memory session available if browser storage is blocked.
    }
  }

  private clearSession(): void {
    this.sessionState.set(null);
    try {
      localStorage.removeItem(SUPABASE_AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup failures.
    }
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      const message = typeof error.error?.message === 'string'
        ? error.error.message
        : typeof error.error?.msg === 'string' ? error.error.msg : 'Supabase authentication failed.';
      return throwError(() => new Error(message));
    }
    return throwError(() => error instanceof Error ? error : new Error('Supabase authentication failed.'));
  }
}
