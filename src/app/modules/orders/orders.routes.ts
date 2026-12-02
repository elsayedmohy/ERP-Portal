import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    canActivate: [permissionGuard(P.ordersRead)],
    loadComponent: () => import('./orders-list/orders-list').then((m) => m.OrdersList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.ordersCreate)],
    loadComponent: () => import('./order-form/order-form').then((m) => m.OrderForm),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.ordersWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./order-form/order-form').then((m) => m.OrderForm),
  },
  {
    path: ':id',
    canActivate: [permissionGuard(P.ordersRead)],
    loadComponent: () => import('./order-detail/order-detail').then((m) => m.OrderDetail),
  },
] satisfies Routes;
