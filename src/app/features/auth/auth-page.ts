import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SupabaseAuthService } from '../../data-access/supabase/supabase-auth.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.scss',
})
export class AuthPage {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(SupabaseAuthService);
  private readonly router = inject(Router);

  readonly isSignUp = signal(false);
  readonly isSubmitting = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly form = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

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
          void this.router.navigateByUrl('/discover');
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
