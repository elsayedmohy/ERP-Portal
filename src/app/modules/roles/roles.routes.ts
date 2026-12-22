import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    loadComponent: () => import('../roles/roles-list/roles-list').then((m) => m.RolesList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.rolesWrite)],
    loadComponent: () => import('../roles/role-form/role-form').then((m) => m.RoleForm),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.rolesWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('../roles/role-form/role-form').then((m) => m.RoleForm),
  },

] satisfies Routes;
