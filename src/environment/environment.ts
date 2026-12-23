export const environment = {
  production: true,
  // Same origin: nginx serves the portal and proxies /api to the backend.
  apiBaseUrl: '/api',
  // Address of the public demo site; the landing page links to it once it is set.
  demoUrl: '',
  demo: null,
} as const;
