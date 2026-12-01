import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./showrooms-list/showrooms-list').then((m) => m.ShowroomsList),
  },
  {
    path: 'new',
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
    loadComponent: () =>
      import('./showroom-form/showroom-form').then((m) => m.ShowroomForm),
  },
] satisfies Routes;
