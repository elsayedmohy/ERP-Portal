import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { finalize, map, Observable, shareReplay } from 'rxjs';
import { APP_CONFIG } from '../config/app-config';
import { TokenService } from './token.service';
import { AuthResponse } from '@core/auth/auth.models';

@Injectable({ providedIn: 'root' })
export class TokenRefreshService {
  private readonly http = inject(HttpClient);
  private readonly tokens = inject(TokenService);
  private readonly config = inject(APP_CONFIG);
  private inFlight$: Observable<string> | null = null;

  refresh(): Observable<string> {
    this.inFlight$ ??= this.http
      .post<AuthResponse>(`${this.config.apiBaseUrl}/auth/refresh`, {
        refreshToken: this.tokens.getRefreshToken(),
      })
      .pipe(
        map((res) => {
          // The backend rotates the refresh token on every refresh, so both
          // tokens must be persisted together.
          this.tokens.setTokens(res.accessToken, res.refreshToken, res.expiresAt);
          return res.accessToken;
        }),
        finalize(() => (this.inFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    return this.inFlight$;
  }
}
