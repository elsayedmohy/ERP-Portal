import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    canActivate: [permissionGuard(P.suppliersRead)],
    loadComponent: () => import('./suppliers-list/suppliers-list').then((m) => m.SuppliersList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.suppliersWrite)],
    loadComponent: () => import('./supplier-form/supplier-form').then((m) => m.SupplierForm),
  },
  { path: ':id', redirectTo: ':id/edit', pathMatch: 'full' },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.suppliersWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./supplier-form/supplier-form').then((m) => m.SupplierForm),
  },
] satisfies Routes;
