import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: 'warehouses',
    canActivate: [permissionGuard(P.warehousesRead)],
    loadComponent: () =>
      import('./warehouse-picker/warehouse-picker').then((m) => m.WarehousePicker),
  },
  {
    path: 'warehouses/:id/movements',
    canActivate: [permissionGuard(P.warehousesRead)],
    loadComponent: () => import('./movements/movements').then((m) => m.StockMovements),
  },
  {
    path: 'warehouses/:id',
    canActivate: [permissionGuard(P.productsRead)],
    loadComponent: () => import('./warehouse-stock/warehouse-stock').then((m) => m.WarehouseStockPage),
  },
  {
    path: 'transfers',
    canActivate: [permissionGuard(P.warehousesRead)],
    loadComponent: () => import('./transfers/transfers').then((m) => m.Transfers),
  },
  {
    path: 'transfers/new',
    canActivate: [permissionGuard(P.productsAdjustStock)],
    loadComponent: () => import('./transfers/transfer-form').then((m) => m.TransferForm),
  },
  {
    path: 'transfers/:id',
    canActivate: [permissionGuard(P.warehousesRead)],
    loadComponent: () => import('./transfers/transfer-detail').then((m) => m.TransferDetail),
  },
  {
    path: 'low',
    canActivate: [permissionGuard(P.productsRead)],
    loadComponent: () => import('./low-stock/low-stock').then((m) => m.LowStock),
  },
  {
    path: 'reconciliation',
    canActivate: [permissionGuard(P.stockReconcile)],
    loadComponent: () => import('./reconciliation/reconciliation').then((m) => m.Reconciliation),
  },
] satisfies Routes;
