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

  it('persists the user as JSON instead of "[object Object]"', () => {
    const service = TestBed.inject(TokenService);
    service.setUser(user);

    expect(localStorage.getItem('user')).toBe(JSON.stringify(user));
  });

  it('restores the user after a hard reload', () => {
    TestBed.inject(TokenService).setUser(user);

    TestBed.resetTestingModule();
    const restored = TestBed.inject(TokenService);

    expect(restored.getUser()).toEqual(user);
  });

  it('ignores a malformed stored user', () => {
    localStorage.setItem('user', '[object Object]');

    const restored = TestBed.inject(TokenService);
    expect(restored.getUser()).toBeNull();
  });

  it('stores access, refresh and expiry together and clears them', () => {
    const service = TestBed.inject(TokenService);
    service.save('access', 'refresh', '2026-12-01T10:00:00Z');

    expect(service.getToken()).toBe('access');
    expect(service.getRefreshToken()).toBe('refresh');
    expect(service.getExpiresAt()).toBe('2026-12-01T10:00:00Z');

    service.clear();
    expect(service.getToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    expect(service.getExpiresAt()).toBeNull();
    expect(service.getUser()).toBeNull();
  });
});
