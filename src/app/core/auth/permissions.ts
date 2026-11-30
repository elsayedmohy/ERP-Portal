/**
 * Exact permission codes from the backend (`PermissionCodes.cs`) and the
 * role → permission matrix from the backend role seeds.
 *
 * `/profile/me` does not expose permissions yet, so the portal derives them
 * from the role name. When the backend adds `permissions` to the profile, the
 * `PermissionService` prefers that list automatically.
 */
export const PERMISSION = {
  usersRead: 'users.read',
  usersWrite: 'users.write',

  rolesRead: 'roles.read',
  rolesWrite: 'roles.write',

  showroomsRead: 'showrooms.read',
  showroomsWrite: 'showrooms.write',
  showroomsAccessAll: 'showrooms.access-all',

  productsRead: 'products.read',
  productsWrite: 'products.write',
  productsAdjustStock: 'products.adjust-stock',
  productsViewCost: 'products.view-cost',

  categoriesRead: 'categories.read',
  categoriesWrite: 'categories.write',

  suppliersRead: 'suppliers.read',
  suppliersWrite: 'suppliers.write',

  purchaseOrdersRead: 'purchase-orders.read',
  purchaseOrdersWrite: 'purchase-orders.write',
  purchaseOrdersUpdateStatus: 'purchase-orders.update-status',

  ordersRead: 'orders.read',
  ordersCreate: 'orders.create',
  ordersWrite: 'orders.write',
  ordersUpdateStatus: 'orders.update-status',
  ordersApproveDiscount: 'orders.approve-discount',
  ordersCheckout: 'orders.checkout',

  invoicesRead: 'invoices.read',
  invoicesWrite: 'invoices.write',
  invoicesPay: 'invoices.pay',
  invoicesPayOnline: 'invoices.pay-online',
  invoicesExport: 'invoices.export',

  warehousesRead: 'warehouses.read',
  warehousesWrite: 'warehouses.write',
  warehousesAccessAll: 'warehouses.access-all',

  stockReconcile: 'stock.reconcile',

  carriersRead: 'carriers.read',
  carriersWrite: 'carriers.write',

  shipmentsRead: 'shipments.read',
  shipmentsBook: 'shipments.book',

  shippingQuotesRead: 'shipping-quotes.read',

  dashboardRead: 'dashboard.read',

  departmentsRead: 'departments.read',
  departmentsWrite: 'departments.write',

  employeesRead: 'employees.read',
  employeesWrite: 'employees.write',
  employeesViewSalary: 'employees.view-salary',

  paymentsWebhooksRead: 'payments.webhooks.read',
  paymentsResolve: 'payments.resolve',
} as const;

export type PermissionCode = (typeof PERMISSION)[keyof typeof PERMISSION];

export const ALL_PERMISSIONS: readonly PermissionCode[] = Object.values(PERMISSION);

export const ROLE_NAMES = [
  'Admin',
  'Manager',
  'InventoryManager',
  'Accountant',
  'Sales',
  'ShowroomUser',
  'User',
] as const;

export type RoleName = (typeof ROLE_NAMES)[number];

const P = PERMISSION;

export const ROLE_PERMISSIONS: Readonly<Record<RoleName, readonly PermissionCode[]>> = {
  Admin: ALL_PERMISSIONS,
  Manager: [
    P.showroomsRead,
    P.showroomsWrite,
    P.showroomsAccessAll,
    P.productsRead,
    P.productsViewCost,
    P.categoriesRead,
    P.suppliersRead,
    P.purchaseOrdersRead,
    P.purchaseOrdersWrite,
    P.purchaseOrdersUpdateStatus,
    P.ordersRead,
    P.ordersWrite,
    P.ordersCreate,
    P.ordersUpdateStatus,
    P.ordersApproveDiscount,
    P.warehousesRead,
    P.invoicesRead,
    P.departmentsRead,
    P.employeesRead,
    P.carriersRead,
    P.carriersWrite,
    P.shipmentsRead,
    P.shipmentsBook,
    P.shippingQuotesRead,
    P.dashboardRead,
  ],
  InventoryManager: [
    P.warehousesRead,
    P.warehousesWrite,
    P.productsRead,
    P.productsWrite,
    P.productsViewCost,
    P.productsAdjustStock,
    P.categoriesRead,
    P.categoriesWrite,
    P.suppliersRead,
    P.suppliersWrite,
    P.purchaseOrdersRead,
    P.purchaseOrdersWrite,
    P.purchaseOrdersUpdateStatus,
    P.carriersRead,
    P.shipmentsRead,
    P.shipmentsBook,
    P.showroomsAccessAll,
    P.shippingQuotesRead,
  ],
  Accountant: [
    P.showroomsRead,
    P.showroomsAccessAll,
    P.ordersRead,
    P.invoicesRead,
    P.invoicesWrite,
    P.invoicesPay,
    P.invoicesExport,
    P.departmentsRead,
    P.employeesRead,
    P.employeesViewSalary,
    P.shipmentsRead,
    P.paymentsResolve,
    P.paymentsWebhooksRead,
  ],
  Sales: [
    P.showroomsRead,
    P.showroomsAccessAll,
    P.productsRead,
    P.categoriesRead,
    P.warehousesRead,
    P.ordersRead,
    P.ordersCreate,
    P.ordersCheckout,
    P.shipmentsRead,
    P.shippingQuotesRead,
  ],
  ShowroomUser: [
    P.ordersRead,
    P.ordersCheckout,
    P.invoicesRead,
    P.invoicesPayOnline,
    P.shippingQuotesRead,
  ],
  User: [P.showroomsRead, P.productsRead, P.categoriesRead, P.ordersRead, P.showroomsAccessAll],
};

export function permissionsForRole(roleName: string | null | undefined): readonly PermissionCode[] {
  if (!roleName) {
    return [];
  }

  return ROLE_PERMISSIONS[roleName as RoleName] ?? [];
}
