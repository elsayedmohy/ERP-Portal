# ERP Portal

The web portal of Damietta Woodworks: catalog, stock, purchasing, sales orders, shipping, invoicing and
payments. Angular 22, Taiga UI 5, signals. It talks to the [Erp.Api](https://github.com/elsayedmohy/Erp.Api)
backend and stores nothing itself.

| Read | For |
| --- | --- |
| [`docs/sprint-plan.md`](docs/sprint-plan.md) | What is done, what is left, and the decisions behind it |
| [`docs/backend-working-scenarios.md`](docs/backend-working-scenarios.md) | Every scenario with its endpoint, permission and errors |

## Run it locally

You need Node 24.15 or later, and the backend running on `http://localhost:5013` (its README explains how).
The backend must allow this origin: `Cors:AllowedOrigins:0 = http://localhost:4200`.

```bash
npm ci
npm start          # http://localhost:4200
```

`/` is the public landing page for visitors; signed-in users go straight to their own home.

Sign in with the backend's `Seed:AdminEmail` and `Seed:AdminPassword`. The other users are created under
Administration → Users.

| Command | Does |
| --- | --- |
| `npm start` | Development server with reload |
| `npm test -- --watch=false` | All tests once |
| `npm run build` | Production build (the demo) in `dist/frontend/browser` |

CI runs the last two on every pull request.

## Demo and company builds

The portal is a public demo by default: the landing page says "Try the demo", the sign-in page lists one button
per role, and a banner says that the data resets every night. It needs a backend filled with `seed-demo site`; the
accounts in `src/environment/environment.demo.ts` must match its `DemoAccounts`.

When a company wants the system for itself, build it with the normal sign-in and no demo accounts:

```bash
npx ng build --configuration production,company
```

`npm start` also shows the normal sign-in form, for the users of your local database.

## Roles

The API decides what a user may do. After sign-in, `GET /profile/me` returns their permissions; the menu,
the routes and the buttons follow that list, so a custom role works without a change here.

| Role | Uses the portal for |
| --- | --- |
| Admin | Everything, including users and roles |
| Manager | Dashboard, showrooms, purchasing, approving discounts, moving orders along, shipments |
| InventoryManager | Products, stock, transfers, purchasing, booking shipments |
| Accountant | Invoices, payments, credit notes, refunds, webhook events, Excel export, salaries |
| Sales | New orders and checkout |
| ShowroomUser | Their own showroom's orders and invoices, and paying online |
| User | Reading showrooms, products and orders |

A page reload signs the user out: the session is kept in memory only, on purpose.

## Structure

```
src/app/core      sign-in, permissions, HTTP, guards
src/app/shared    components, forms, labels and formats used by several screens
src/app/modules   one folder per area; its API calls and types are in data/
src/app/layout    menu and page frame
```

Money is shown with the `money` pipe and times with `dateTime` (Cairo time). Changes to an order send its
version in `If-Match`; when somebody else changed it first, the page loads the new one and says so.

## Deploy

The portal has no server of its own. The backend repository builds it into its nginx image, which serves
the portal at `/` and passes `/api` on, so both share one address and no CORS is needed.

1. Check out both repositories next to each other:

   ```
   somewhere/
   ├── ERP           the backend
   └── ERP-Portal    this repository
   ```

   For another location, set `PORTAL_DIR` in `ERP/deploy/.env.prod`.
2. Follow "Deploy" in the backend README: secrets, certificate, `docker compose up`, `smoke.sh`.

Release both together: the portal expects the API of the same release. Online payments and their sandbox test
are described there too.
