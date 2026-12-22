export const environment = {
  production: true,
  // Same origin: nginx serves the portal and proxies /api to the backend.
  apiBaseUrl: '/api',
} as const;
