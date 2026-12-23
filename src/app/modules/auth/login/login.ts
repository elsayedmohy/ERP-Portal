import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { FieldError } from '@shared/forms/field-error';
import { UI } from '@shared/ui';
import { APP_CONFIG } from '@core/config/app-config';
import { AuthService } from '@core/auth/auth.service';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';

@Component({
  selector: 'app-login',
  imports: [...UI, FieldError],
  templateUrl: './login.html',
  styles: `
    :host {
      inline-size: 100%;
      max-inline-size: 26rem;
    }

    .role {
      block-size: auto;
      justify-content: flex-start;
      padding-block: 0.75rem;
      text-align: start;
      white-space: normal;
    }
  `,
})
export class Login {
  protected readonly auth = inject(AuthService);
  protected readonly alert = inject(AlertService);
  protected readonly router = inject(Router);

  protected readonly demo = inject(APP_CONFIG).demo;

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.signIn(email, password);
  }

  protected signIn(email: string, password: string): void {
    this.auth.login({ email, password }).subscribe({
      next: (result) => {
        this.router.navigate(['/']);
      },
      error: (error) => {
        this.alert.error(error.message);
      },
    });
  }
}
