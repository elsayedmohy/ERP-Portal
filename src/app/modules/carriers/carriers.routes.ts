import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    canActivate: [permissionGuard(P.carriersRead)],
    loadComponent: () => import('./carriers-list/carriers-list').then((m) => m.CarriersList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.carriersWrite)],
    loadComponent: () => import('./carrier-form/carrier-form').then((m) => m.CarrierForm),
  },
  {
    path: ':id',
    canActivate: [permissionGuard(P.carriersRead)],
    loadComponent: () => import('./carrier-detail/carrier-detail').then((m) => m.CarrierDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.carriersWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./carrier-form/carrier-form').then((m) => m.CarrierForm),
  },
] satisfies Routes;
