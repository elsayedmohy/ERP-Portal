import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export default [
  {
    path: 'refunds',
    canActivate: [permissionGuard(P.paymentsResolve)],
    loadComponent: () => import('./refunds-list/refunds-list').then((m) => m.RefundsList),
  },
  {
    path: 'webhook-events',
    canActivate: [permissionGuard(P.paymentsWebhooksRead)],
    loadComponent: () =>
      import('./webhook-events-list/webhook-events-list').then((m) => m.WebhookEventsList),
  },
  {
    path: 'webhook-events/:id',
    canActivate: [permissionGuard(P.paymentsWebhooksRead)],
    loadComponent: () =>
      import('./webhook-event-detail/webhook-event-detail').then((m) => m.WebhookEventDetail),
  },
] satisfies Routes;
