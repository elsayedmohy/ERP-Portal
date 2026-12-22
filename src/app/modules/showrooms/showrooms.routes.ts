import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./showrooms-list/showrooms-list').then((m) => m.ShowroomsList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.showroomsWrite)],
    loadComponent: () =>
      import('./showroom-form/showroom-form').then((m) => m.ShowroomForm),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./showroom-detail/showroom-detail').then((m) => m.ShowroomDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.showroomsWrite)],
    loadComponent: () =>
      import('./showroom-form/showroom-form').then((m) => m.ShowroomForm),
  },
] satisfies Routes;
