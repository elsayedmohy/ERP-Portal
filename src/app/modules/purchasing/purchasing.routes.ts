import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    canActivate: [permissionGuard(P.purchaseOrdersRead)],
    loadComponent: () =>
      import('./purchase-orders-list/purchase-orders-list').then((m) => m.PurchaseOrdersList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.purchaseOrdersWrite)],
    loadComponent: () =>
      import('./purchase-order-form/purchase-order-form').then((m) => m.PurchaseOrderForm),
  },
  {
    path: ':id',
    canActivate: [permissionGuard(P.purchaseOrdersRead)],
    loadComponent: () =>
      import('./purchase-order-detail/purchase-order-detail').then((m) => m.PurchaseOrderDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.purchaseOrdersWrite)],
    data: { mode: 'edit' },
    loadComponent: () =>
      import('./purchase-order-form/purchase-order-form').then((m) => m.PurchaseOrderForm),
  },
] satisfies Routes;
