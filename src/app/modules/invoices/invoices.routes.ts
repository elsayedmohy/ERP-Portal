import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./invoices-list/invoices-list').then((m) => m.InvoicesList),
  },
  {
    path: ':id',
    loadComponent: () => import('./invoice-detail/invoice-detail').then((m) => m.InvoiceDetail),
  },
] satisfies Routes;
