import { Injectable, signal } from '@angular/core';
import { User } from '../../modules/profile/data/model';

const LEGACY_STORAGE_KEYS = [
  'access_token',
  'refresh_token',
  'access_token_expires_at',
  'user',
] as const;

@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly token = signal<string | null>(null);
  private readonly refreshToken = signal<string | null>(null);
  private readonly expiresAt = signal<string | null>(null);
  private readonly user = signal<User | null>(null);
  readonly tokenSignal = this.token.asReadonly();
  readonly userSignal = this.user.asReadonly();
  readonly expiresAtSignal = this.expiresAt.asReadonly();

  constructor() {
    purgeLegacyStorage();
  }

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
  }

  save(accessToken: string, refreshToken?: string, expiresAt?: string): void {
    this.token.set(accessToken);

    if (refreshToken) {
      this.refreshToken.set(refreshToken);
    }

    if (expiresAt) {
      this.expiresAt.set(expiresAt);
    }
  }

  setTokens(accessToken: string, refreshToken: string, expiresAt?: string): void {
    this.save(accessToken, refreshToken, expiresAt);
  }

  clear(): void {
    this.token.set(null);
    this.refreshToken.set(null);
    this.expiresAt.set(null);
    this.user.set(null);
  }
}

function purgeLegacyStorage(): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
    }
  }
}
