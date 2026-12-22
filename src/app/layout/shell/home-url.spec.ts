import { TestBed } from '@angular/core/testing';
import { PermissionCode, PERMISSION as P } from '@core/auth/permissions';
import { TokenService } from '@core/auth/token.service';
import { homeUrl } from './home-url';

describe('homeUrl', () => {
  const homeFor = (roleName: string, permissions?: PermissionCode[]): string => {
    TestBed.inject(TokenService).setUser({
      id: '1',
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.c',
      phoneNumber: '',
      role: { id: '1', name: roleName },
      permissions,
    });
    return TestBed.runInInjectionContext(homeUrl);
  };

  it('opens the dashboard only for users who may read it', () => {
    expect(homeFor('Manager', [P.dashboardRead, P.ordersRead])).toBe('/dashboard');
    expect(homeFor('ShowroomUser', [P.ordersRead, P.invoicesRead])).toBe('/orders');
  });

  it('uses the permissions of a custom role, not its name', () => {
    expect(homeFor('Buyer', [P.suppliersRead])).toBe('/suppliers');
  });

  it('trusts an empty permission list over the role map', () => {
    expect(homeFor('Admin', [])).toBe('/profile');
  });
});
