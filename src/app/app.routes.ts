import { Routes } from '@angular/router';
import { AuthLayout } from './layout/auth-layout/auth-layout';
import { homeUrl } from './layout/shell/home-url';
import { Shell } from './layout/shell/shell';
import { authGuard } from '@core/guards/auth.guard';
import { permissionGuard } from '@core/guards/permission.guard';
import { PERMISSION as P } from '@core/auth/permissions';

export const routes: Routes = [
  {
    path: 'auth',
    component: AuthLayout,
    children: [
      {
        path: 'login',
        loadComponent: () => import('./modules/auth/login/login').then((m) => m.Login),
      },
    ],
  },
  {
    // Public: the customer comes back from the payment page without a session.
    path: 'payment-result',
    component: AuthLayout,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./modules/payments/payment-result/payment-result').then((m) => m.PaymentResult),
      },
    ],
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: homeUrl },
      {
        path: 'dashboard',
        canActivate: [permissionGuard(P.dashboardRead)],
        loadComponent: () => import('./modules/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'profile',
        loadComponent: () => import('./modules/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'forbidden',
        loadComponent: () =>
          import('./modules/errors/forbidden/forbidden').then((m) => m.Forbidden),
      },
      // Level 1
      {
        path: 'users',
        canActivate: [permissionGuard(P.usersRead)],
        loadChildren: () => import('./modules/users/users.routes'),
      },
      {
        path: 'roles',
        canActivate: [permissionGuard(P.rolesRead)],
        loadChildren: () => import('./modules/roles/roles.routes'),
      },
      {
        path: 'showrooms',
        canActivate: [permissionGuard(P.showroomsRead)],
        loadChildren: () => import('./modules/showrooms/showrooms.routes'),
      },
      {
        path: 'products',
        canActivate: [permissionGuard(P.productsRead)],
        loadChildren: () => import('./modules/products/products.routes'),
      },
      {
        path: 'categories',
        canActivate: [permissionGuard(P.categoriesRead)],
        loadChildren: () => import('./modules/categories/categories.routes'),
      },
      {
        path: 'materials',
        canActivate: [permissionGuard(P.productsRead)],
        loadChildren: () => import('./modules/materials/materials.routes'),
      },
      {
        path: 'warehouses',
        canActivate: [permissionGuard(P.warehousesRead)],
        loadChildren: () => import('./modules/warehouses/warehouses.routes'),
      },
      {
        path: 'stock',
        loadChildren: () => import('./modules/stock/stock.routes'),
      },
      {
        path: 'suppliers',
        canActivate: [permissionGuard(P.suppliersRead)],
        loadChildren: () => import('./modules/suppliers/suppliers.routes'),
      },
      {
        path: 'purchasing',
        canActivate: [permissionGuard(P.purchaseOrdersRead)],
        loadChildren: () => import('./modules/purchasing/purchasing.routes'),
      },
      {
        path: 'carriers',
        canActivate: [permissionGuard(P.carriersRead)],
        loadChildren: () => import('./modules/carriers/carriers.routes'),
      },
      {
        path: 'shipping',
        loadChildren: () => import('./modules/shipping/shipping.routes'),
      },
      {
        path: 'orders',
        canActivate: [permissionGuard(P.ordersRead)],
        loadChildren: () => import('./modules/orders/orders.routes'),
      },
      {
        path: 'invoices',
        canActivate: [permissionGuard(P.invoicesRead)],
        loadChildren: () => import('./modules/invoices/invoices.routes'),
      },
      {
        path: 'payments',
        loadChildren: () => import('./modules/payments/payments.routes'),
      },
      {
        path: 'exports/invoices',
        canActivate: [permissionGuard(P.invoicesExport)],
        loadComponent: () =>
          import('./modules/exports/invoice-export/invoice-export').then((m) => m.InvoiceExport),
      },
      {
        path: 'employees',
        canActivate: [permissionGuard(P.employeesRead)],
        loadChildren: () => import('./modules/employees/employees.routes'),
      },
      {
        path: 'departments',
        canActivate: [permissionGuard(P.departmentsRead)],
        loadChildren: () => import('./modules/departments/departments.routes'),
      },
      // Level 2
      { path: 'projects', loadChildren: () => import('./modules/projects/projects.routes') },
      { path: 'tasks', loadChildren: () => import('./modules/tasks/tasks.routes') },
      // Level 3
      { path: 'reports', loadChildren: () => import('./modules/reports/reports.routes') },
      { path: 'automation', loadChildren: () => import('./modules/automation/automation.routes') },
      {
        path: 'notifications',
        loadChildren: () => import('./modules/notifications/notifications.routes'),
      },
      { path: 'audit', loadChildren: () => import('./modules/audit/audit.routes') },
    ],
  },
  { path: '**', redirectTo: '' },
];
