import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./warehouses').then((m) => m.Warehouses),
  },
] satisfies Routes;
