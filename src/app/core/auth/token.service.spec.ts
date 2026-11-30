import { TestBed } from '@angular/core/testing';
import { TokenService } from './token.service';
import { User } from '../../modules/profile/data/model';

const user: User = {
  id: 'user-1',
  firstName: 'Mona',
  lastName: 'Ali',
  email: 'mona@example.com',
  phoneNumber: '01000000000',
  role: { id: 'role-1', name: 'Admin' },
};

describe('TokenService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('keeps the user in memory without writing to localStorage', () => {
    const service = TestBed.inject(TokenService);
    service.setUser(user);

    expect(service.getUser()).toEqual(user);
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('keeps tokens and expiry in memory', () => {
    const service = TestBed.inject(TokenService);
    service.save('access', 'refresh', '2026-12-01T10:00:00Z');

    expect(service.getToken()).toBe('access');
    expect(service.getRefreshToken()).toBe('refresh');
    expect(service.getExpiresAt()).toBe('2026-12-01T10:00:00Z');

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('access_token_expires_at')).toBeNull();
  });

  it('does not restore a session in a new instance (reload signs out)', () => {
    const service = TestBed.inject(TokenService);
    service.save('access', 'refresh', '2026-12-01T10:00:00Z');
    service.setUser(user);

    TestBed.resetTestingModule();
    const restored = TestBed.inject(TokenService);

    expect(restored.isAuthenticated()).toBe(false);
    expect(restored.getUser()).toBeNull();
  });

  it('removes tokens and the user on clear', () => {
    const service = TestBed.inject(TokenService);
    service.save('access', 'refresh', '2026-12-01T10:00:00Z');
    service.setUser(user);

    service.clear();

    expect(service.getToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    expect(service.getExpiresAt()).toBeNull();
    expect(service.getUser()).toBeNull();
  });

  it('purges legacy localStorage keys from older builds', () => {
    localStorage.setItem('access_token', 'old');
    localStorage.setItem('refresh_token', 'old');
    localStorage.setItem('access_token_expires_at', 'old');
    localStorage.setItem('user', '{"id":"old"}');

    TestBed.inject(TokenService);

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
    expect(localStorage.getItem('access_token_expires_at')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
