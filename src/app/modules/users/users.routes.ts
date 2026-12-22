import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  { path: '', loadComponent: () => import('./users-list/users-list').then((m) => m.UsersList) },
  {
    path: 'new',
    canActivate: [permissionGuard(P.usersWrite)],
    loadComponent: () => import('./user-form/user-form').then((m) => m.UserForm),
  },
  {
    path: ':id/warehouses',
    loadComponent: () => import('./user-warehouses/user-warehouses').then((m) => m.UserWarehouses),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.usersWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./user-form/user-form').then((m) => m.UserForm),
  },
] satisfies Routes;
