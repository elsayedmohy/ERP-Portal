import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  { path: '', redirectTo: 'quotes', pathMatch: 'full' },
  {
    path: 'quotes',
    canActivate: [permissionGuard(P.shippingQuotesRead)],
    loadComponent: () => import('./quote/quote').then((m) => m.ShippingQuotePage),
  },
  {
    path: 'awaiting',
    canActivate: [permissionGuard(P.shipmentsRead)],
    loadComponent: () => import('./awaiting/awaiting').then((m) => m.AwaitingShipments),
  },
] satisfies Routes;
