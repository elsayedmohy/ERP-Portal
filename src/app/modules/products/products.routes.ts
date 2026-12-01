import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: '',
    loadComponent: () => import('./products-list/products-list').then((m) => m.ProductsList),
  },
  {
    path: 'new',
    canActivate: [permissionGuard(P.productsWrite)],
    loadComponent: () => import('./product-form/product-form').then((m) => m.ProductForm),
  },
  {
    path: ':id',
    loadComponent: () => import('./product-detail/product-detail').then((m) => m.ProductDetail),
  },
  {
    path: ':id/edit',
    canActivate: [permissionGuard(P.productsWrite)],
    data: { mode: 'edit' },
    loadComponent: () => import('./product-form/product-form').then((m) => m.ProductForm),
  },
  {
    path: ':id/stock',
    canActivate: [permissionGuard(P.productsAdjustStock)],
    loadComponent: () =>
      import('./stock-adjustment/stock-adjustment').then((m) => m.StockAdjustment),
  },
] satisfies Routes;
