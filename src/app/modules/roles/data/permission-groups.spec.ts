import { groupPermissions, permissionLabel } from './permission-groups';

describe('permission labels', () => {
  it('names every part of the code', () => {
    expect(permissionLabel('orders.read')).toBe('View');
    expect(permissionLabel('orders.write')).toBe('Edit');
    expect(permissionLabel('products.adjust-stock')).toBe('Adjust stock');
    expect(permissionLabel('payments.webhooks.read')).toBe('View webhooks');
  });

  it('groups by module, viewing and editing first', () => {
    expect(
      groupPermissions(['orders.checkout', 'orders.write', 'purchase-orders.read', 'orders.read']),
    ).toEqual([
      {
        module: 'orders',
        label: 'Orders',
        codes: ['orders.read', 'orders.write', 'orders.checkout'],
      },
      { module: 'purchase-orders', label: 'Purchase orders', codes: ['purchase-orders.read'] },
    ]);
  });
});
