import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    loadComponent: () => import('./employees-list/employees-list').then((m) => m.EmployeesList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.employeesWrite)],
    loadComponent: () => import('./employee-form/employee-form').then((m) => m.EmployeeForm),
  },
  {
    path: ':id',
    loadComponent: () => import('./employee-detail/employee-detail').then((m) => m.EmployeeDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.employeesWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./employee-form/employee-form').then((m) => m.EmployeeForm),
  },
] satisfies Routes;
