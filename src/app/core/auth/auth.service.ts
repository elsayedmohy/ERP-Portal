import { inject, Injectable } from '@angular/core';
import { catchError, finalize, map, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { TokenService } from '@core/auth/token.service';
import { AuthResponse, LoginRequest } from '@core/auth/auth.models';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { Router } from '@angular/router';
import { ProfileService } from '../../modules/profile/data/profile.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly tokenService = inject(TokenService);
  private readonly profileService = inject(ProfileService);

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.api.post<AuthResponse>('auth/login', credentials).pipe(
      tap((response) => this.persist(response)),
      // Load the user (name + role) before the caller navigates into the shell.
      // A profile failure must not turn a valid login into a failure.
      switchMap((response) =>
        this.profileService.refresh().pipe(
          catchError(() => of(null)),
          map(() => response),
        ),
      ),
      catchError((error: unknown) => throwError(() => toApiErrorResponse(error))),
    );
  }

  logout(): void {
    const refreshToken = this.tokenService.getRefreshToken();

    const finish = (): void => {
      this.tokenService.clear();
      this.profileService.clear();
      void this.router.navigate(['/auth/login']);
    };

    if (!refreshToken) {
      finish();
      return;
    }

    this.api
      .post<void>('auth/logout', { refreshToken })
      .pipe(
        catchError(() => of(void 0)),
        finalize(finish),
      )
      .subscribe();
  }

  private persist(response: AuthResponse): void {
    this.tokenService.save(
      response.accessToken,
      response.refreshToken,
      response.expiresAt,
    );
  }
}
