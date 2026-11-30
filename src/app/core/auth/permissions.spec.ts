import {
  ALL_PERMISSIONS,
  PERMISSION as P,
  ROLE_PERMISSIONS,
  permissionsForRole,
} from './permissions';

describe('permission matrix', () => {
  it('gives Admin every backend permission', () => {
    expect(ROLE_PERMISSIONS.Admin).toEqual(ALL_PERMISSIONS);
  });

  it('matches the backend Sales seed', () => {
    const sales = permissionsForRole('Sales');
    expect(sales).toContain(P.ordersCreate);
    expect(sales).toContain(P.ordersCheckout);
    expect(sales).not.toContain(P.usersRead);
    expect(sales).not.toContain(P.invoicesWrite);
  });

  it('limits a ShowroomUser to their own sales/finance actions', () => {
    const showroom = permissionsForRole('ShowroomUser');
    expect(showroom).toContain(P.ordersRead);
    expect(showroom).toContain(P.invoicesPayOnline);
    expect(showroom).not.toContain(P.showroomsWrite);
  });

  it('returns no permissions for an unknown or missing role', () => {
    expect(permissionsForRole('Nope')).toEqual([]);
    expect(permissionsForRole(null)).toEqual([]);
  });
});
