import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { SupabaseAuthService } from '../../data-access/supabase/supabase-auth.service';
import { SupabaseUserDataService } from '../../data-access/supabase/supabase-user-data.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.scss',
})
export class AuthPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(SupabaseAuthService);
  private readonly userData = inject(SupabaseUserDataService);
  private readonly router = inject(Router);

  readonly isSignUp = signal(false);
  readonly user = this.auth.user;
  readonly isSubmitting = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  signOut(): void {
    this.isSubmitting.set(true);
    this.auth.signOut().subscribe({
      next: () => { this.isSubmitting.set(false); this.message.set('You have been signed out.'); },
      error: (error: Error) => { this.isSubmitting.set(false); this.error.set(error.message); },
    });
  }

  toggleMode(): void {
    this.isSignUp.update((value) => !value);
    this.message.set('');
    this.error.set('');
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.message.set('');
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    const request = this.isSignUp() ? this.auth.signUp(email, password) : this.auth.signIn(email, password);
    request.subscribe({
      next: (session) => {
        this.isSubmitting.set(false);
        if (session) {
          this.userData.downloadAndMergeCloudData().pipe(
            switchMap(() => this.userData.uploadLocalData()),
          ).subscribe({
            next: () => { window.location.assign('/discover'); },
            error: (syncError: Error) => {
              this.isSubmitting.set(false);
              this.error.set('Signed in, but cloud sync failed: ' + syncError.message);
            },
          });
        } else {
          this.message.set('Account created. Check your email to confirm your address, then sign in.');
        }
      },
      error: (error: Error) => {
        this.isSubmitting.set(false);
        this.error.set(error.message);
      },
    });
  }
}
