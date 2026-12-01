import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./materials').then((m) => m.Materials),
  },
] satisfies Routes;
