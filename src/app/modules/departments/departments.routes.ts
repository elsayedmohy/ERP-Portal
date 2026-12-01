import { Routes } from '@angular/router';

export default [
  { path: '', loadComponent: () => import('./departments').then((m) => m.Departments) },
] satisfies Routes;
