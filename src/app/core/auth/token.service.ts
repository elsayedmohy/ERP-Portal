import { inject, Injectable, signal } from '@angular/core';
import { APP_CONFIG } from '../config/app-config';
import { User } from '../../modules/profile/data/model';

@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly config = inject(APP_CONFIG);
  private readonly token = signal<string | null>(this.read(this.config.tokenStorageKey));
  private readonly refreshToken = signal<string | null>(
    this.read(this.config.refreshTokenStorageKey),
  );
  private readonly expiresAt = signal<string | null>(
    this.read(this.config.expiresAtStorageKey),
  );
  private readonly user = signal<User | null>(this.readUser());
  readonly tokenSignal = this.token.asReadonly();
  readonly userSignal = this.user.asReadonly();
  readonly expiresAtSignal = this.expiresAt.asReadonly();

  getToken(): string | null {
    return this.token();
  }

  getRefreshToken(): string | null {
    return this.refreshToken();
  }

  getExpiresAt(): string | null {
    return this.expiresAt();
  }

  getUser(): User | null {
    return this.user();
  }

  isAuthenticated(): boolean {
    return this.token() !== null;
  }

  /** True when the access token is missing, unparseable or close to expiry. */
  isExpired(skewSeconds = 15): boolean {
    const value = this.expiresAt();
    if (!value) {
      return false;
    }

    const timestamp = Date.parse(value);
    if (Number.isNaN(timestamp)) {
      return false;
    }

    return Date.now() + skewSeconds * 1000 >= timestamp;
  }

  setUser(user: User | null): void {
    this.user.set(user);
    if (user) {
      this.write(this.config.userStorageKey, JSON.stringify(user));
    } else {
      this.remove(this.config.userStorageKey);
    }
  }

  save(accessToken: string, refreshToken?: string, expiresAt?: string): void {
    this.write(this.config.tokenStorageKey, accessToken);
    this.token.set(accessToken);

    if (refreshToken) {
      this.write(this.config.refreshTokenStorageKey, refreshToken);
      this.refreshToken.set(refreshToken);
    }

    if (expiresAt) {
      this.write(this.config.expiresAtStorageKey, expiresAt);
      this.expiresAt.set(expiresAt);
    }
  }

  setTokens(accessToken: string, refreshToken: string, expiresAt?: string): void {
    this.save(accessToken, refreshToken, expiresAt);
  }

  clear(): void {
    this.remove(this.config.tokenStorageKey);
    this.remove(this.config.refreshTokenStorageKey);
    this.remove(this.config.expiresAtStorageKey);
    this.remove(this.config.userStorageKey);
    this.token.set(null);
    this.refreshToken.set(null);
    this.expiresAt.set(null);
    this.user.set(null);
  }

  private read(key: string): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage can be unavailable (private mode, quota). The in-memory signal
      // still keeps the session working for the current tab.
    }
  }

  private remove(key: string): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore unavailable storage.
    }
  }

  private readUser(): User | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    try {
      const raw = localStorage.getItem(this.config.userStorageKey);
      if (!raw) {
        return null;
      }

      const parsed: unknown = JSON.parse(raw);
      return isUser(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

function isUser(value: unknown): value is User {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<User>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.firstName === 'string' &&
    typeof candidate.lastName === 'string' &&
    typeof candidate.email === 'string' &&
    !!candidate.role &&
    typeof candidate.role === 'object' &&
    typeof candidate.role.name === 'string'
  );
}
