import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { TokenService } from '@core/auth/token.service';
import { TokenRefreshService } from '@core/auth/token-refresh.service';
import { AlertService } from '@core/services/alert.service';
import { getRetryAfterSeconds, statusMessage } from '@core/utils/api-error.util';

const NO_REFRESH = [
  'auth/login',
  'auth/register',
  'auth/refresh',
  'auth/logout',
];

let lastRateLimitNoticeAt = 0;

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  const tokens = inject(TokenService);
  const refresher = inject(TokenRefreshService);
  const injector = inject(Injector);

  const logout = () => {
    tokens.clear();
    void router.navigate(['/auth/login']);
  };

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 429) {
        notifyRateLimit(injector, error);
      }

      const is401 = error instanceof HttpErrorResponse && error.status === 401;
      if (!is401 || NO_REFRESH.some((path) => request.url.endsWith(path))) {
        return throwError(() => error);
      }

      if (!tokens.getRefreshToken()) {
        logout();
        return throwError(() => error);
      }

      return refresher.refresh().pipe(
        catchError((refreshError: unknown) => {
          logout();
          return throwError(() => refreshError);
        }),
        switchMap((accessToken) =>
          next(request.clone({ setHeaders: { Authorization: `Bearer ${accessToken}` } })).pipe(
            // Replay exactly once. A second 401 means the new token is also
            // unusable (revoked/expired), so end the session.
            catchError((replayError: unknown) => {
              if (replayError instanceof HttpErrorResponse && replayError.status === 401) {
                logout();
              }

              return throwError(() => replayError);
            }),
          ),
        ),
      );
    }),
  );
};

function notifyRateLimit(injector: Injector, error: HttpErrorResponse): void {
  const now = Date.now();
  if (now - lastRateLimitNoticeAt < 5000) {
    return;
  }

  lastRateLimitNoticeAt = now;

  // Resolve the toast service lazily: most requests never hit this branch, and
  // unit tests can run the interceptor without Taiga UI providers.
  try {
    injector.get(AlertService).error(statusMessage(429, getRetryAfterSeconds(error)));
  } catch {
    // No notification UI available (e.g. tests) — the error still propagates.
  }
}
