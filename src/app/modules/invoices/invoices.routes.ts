import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    loadComponent: () => import('./invoices-list/invoices-list').then((m) => m.InvoicesList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.invoicesWrite)],
    loadComponent: () => import('./invoice-form/invoice-form').then((m) => m.InvoiceForm),
  },
  {
    path: ':id',
    loadComponent: () => import('./invoice-detail/invoice-detail').then((m) => m.InvoiceDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.invoicesWrite)],
    loadComponent: () => import('./invoice-form/invoice-form').then((m) => m.InvoiceForm),
  },
] satisfies Routes;
