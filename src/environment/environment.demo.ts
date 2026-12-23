export const environment = {
  production: true,
  // Same origin: nginx serves the portal and proxies /api to the backend.
  apiBaseUrl: '/api',
  // The accounts of `seed-demo site` in the backend (DemoAccounts). The password is public on purpose.
  demo: {
    password: 'Try-the-demo-1',
    accounts: [
      {
        email: 'manager@demo.example',
        role: 'Manager',
        does: 'Approves discounts, books trucks, sees the dashboard',
      },
      {
        email: 'sales@demo.example',
        role: 'Sales',
        does: 'Writes orders and checks stock',
      },
      {
        email: 'inventory@demo.example',
        role: 'Inventory manager',
        does: 'Receives purchases, moves and counts stock',
      },
      {
        email: 'accountant@demo.example',
        role: 'Accountant',
        does: 'Issues invoices, records payments, exports the year',
      },
      {
        email: 'showroom@demo.example',
        role: 'Showroom user',
        does: 'Sees the orders and invoices of one showroom',
      },
    ],
  },
} as const;
