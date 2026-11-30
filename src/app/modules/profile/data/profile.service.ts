import { inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, Observable, of, tap } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { TokenService } from '@core/auth/token.service';
import { User } from './model';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly api = inject(ApiService);
  private readonly tokens = inject(TokenService);

  readonly profile = signal<User | null>(null);
  readonly loaded = signal(false);

  /**
   * Runs once at application start. The session is memory-only, so a fresh page
   * load has no token and goes straight to the login screen. If a session is
   * already in memory (e.g. an in-app navigation), the profile is refreshed
   * before the shell renders.
   */
  bootstrap(): Observable<User | null> {
    if (!this.tokens.isAuthenticated()) {
      this.loaded.set(true);
      return of(null);
    }

    return this.refresh().pipe(
      catchError((error: unknown) => {
        this.profile.set(null);
        this.loaded.set(true);

        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.tokens.clear();
        }

        return of(null);
      }),
    );
  }

  load(): void {
    this.refresh().subscribe({
      error: () => {
        this.profile.set(null);
        this.loaded.set(true);
      },
    });
  }

  refresh(): Observable<User> {
    return this.api.get<User>('profile/me').pipe(tap((profile) => this.apply(profile)));
  }

  clear(): void {
    this.profile.set(null);
    this.loaded.set(false);
  }

  private apply(profile: User): void {
    this.profile.set(profile);
    this.loaded.set(true);
    this.tokens.setUser(profile);
  }
}
