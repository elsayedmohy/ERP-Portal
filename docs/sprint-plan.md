# ERP Portal — Sprint Plan (one branch per sprint)

> Planning branch: `plan/backend-working-scenarios`
> Detailed reference: [`backend-working-scenarios.md`](./backend-working-scenarios.md)
> Backend source of truth: [elsayedmohy/Erp.Api](https://github.com/elsayedmohy/Erp.Api)
> OpenAPI (local API): `http://localhost:5013/swagger`

This is the execution roadmap. The reference document holds the backend contract,
the frontend audit, the full scenario catalogue and the open questions. This document
turns those scenarios into ordered sprints and gives each sprint its own branch.

---

## 1. How the branch-per-sprint workflow works

| Rule | Value |
| --- | --- |
| Branch naming | `sprint/NN-short-name` (zero-padded number) |
| Base | Cut from `main` **after** the previous sprint is merged (trunk-based) |
| PR target | `main`, one PR per sprint |
| PR size | One sprint = one shippable increment; squash-merge |
| Merge gate | Sprint exit demo passes + no mock imports in touched modules |
| Rollback | Revert the sprint merge commit; each sprint is independently releasable |

**If you prefer stacked branches** (start sprint N before N-1 merges), cut
`sprint/NN-*` from `sprint/NN-1-*` and set the PR base to the previous sprint branch.
Do not mix the two styles.

**Definition of Done (every sprint):**

- Uses only documented endpoints; zero `@mock/mock-data` imports in the touched modules.
- Loading / empty / error / forbidden states exist.
- Permissions and row-level showroom scope respected.
- Order mutations send `If-Match` and handle 428 / 409 `order_changed`.
- Dates are `yyyy-MM-dd` (Cairo business dates) and money is EGP with 2 decimals.
- `ng build` passes; manual happy-path + one failure-path check recorded in the PR.

---

## 2. Sprint map

| Sprint | Branch | Goal | Depends on | Demo |
| --- | --- | --- | --- | --- |
| 0 | `sprint/00-contract-foundation` | Trustworthy session, API layer, errors, permissions, formatters | — | Login → reload → still signed in; refresh rotates; 403 page; blob download |
| 1 | `sprint/01-identity-showrooms` | Users, roles, warehouses access, showrooms | 0 | Admin creates a user + role; showroom delete guard shows open business |
| 2 | `sprint/02-catalog-hr` | Products, categories, materials, departments, employees | 0 | Create product with material; cost hidden without permission; salary hidden |
| 3 | `sprint/03-inventory` | Warehouses, stock, adjustments, movements, transfers, low stock, reconciliation | 2 | Adjust stock; transfer between warehouses; low-stock list |
| 4 | `sprint/04-purchasing-shipping` | Suppliers, purchase orders, carriers/rates/quotes, awaiting shipments | 2, 3 | Receive a PO (stock in); quote a governorate; see awaiting orders |
| 5 | `sprint/05-sales-orders` | Order lifecycle, concurrency, shipment booking | 3, 4 | Draft → Confirmed → Preparing → Shipped → Delivered; 409 on stale edit |
| 6 | `sprint/06-checkout` | Confirm-and-pay flow | 5 | Start checkout, pay in sandbox, invoice appears after webhook |
| 7 | `sprint/07-invoicing` | Invoices, payments, credit notes, PDF, online payment | 5, 6 | Issue from order; partial payment; credit note; PDF |
| 8 | `sprint/08-payments-exports` | Review queue, refunds, webhook events, Excel exports | 7 | Retry a failed refund; download a completed export |
| 9 | `sprint/09-dashboard-cleanup` | Dashboard, remove obsolete modules, delete mock data | 1–8 | Dashboard from API; navigation clean; `src/app/mock` deleted |
| 10 | `sprint/10-hardening-release` | E2E smoke, a11y, performance, docs, deploy config | 9 | Full role-based smoke run; production build |

```mermaid
flowchart LR
    S0[0 Contract] --> S1[1 Identity/Showrooms]
    S0 --> S2[2 Catalog/HR]
    S2 --> S3[3 Inventory]
    S3 --> S4[4 Purchasing/Shipping]
    S4 --> S5[5 Sales Orders]
    S5 --> S6[6 Checkout]
    S6 --> S7[7 Invoicing]
    S7 --> S8[8 Payments/Exports]
    S1 --> S9[9 Dashboard/Cleanup]
    S8 --> S9
    S9 --> S10[10 Hardening]
```

> Sprint 1 and Sprint 2 can run in parallel after Sprint 0 (different modules).

---

## 3. Sprint details

### Sprint 0 — Contract foundation

**Branch:** `sprint/00-contract-foundation`
**Goal:** the portal can log in, keep a session, call the API safely, show real errors,
gate by permission and format dates/money consistently. Everything else is blocked on this.
**Depends on:** —

**Backlog**

- [x] **AUTH-01/02/03/04/05** Fix `AuthResponse` → `accessToken`; update `AuthService`
      and `TokenRefreshService`; rotate both tokens on refresh; replay once then log out.
- [x] Keep tokens, expiry and the user profile **in memory only** — no `localStorage`
      or `sessionStorage` for session data; purge legacy keys left by older builds.
- [x] Bootstrap `GET /profile/me` after login/before the shell renders; put the real user
      in `TokenService`; remove `MOCK_CURRENT_USER` and `MOCK_NOTIFICATIONS` from the shell.
- [x] **AUTH-06** `POST /users/{id}/logout-all` wiring (UI lands in Sprint 1).
- [x] Extend `ApiService` / `RequestOptions` with custom headers (`If-Match`, `Accept`)
      and `responseType: 'blob'`; add `download(path)` helper.
- [x] Normalize ProblemDetails (`title`, `detail`, `errors`, `code`, `correlationId`);
      map 400 / 401 / 403 / 404 / 409 / 423 / 428 / 429 / 499 / 504 to friendly states.
      Add a 403 page and a global 429 message with `Retry-After`.
- [x] Add `PermissionService` + `*hasPermission` directive + permission route guard.
      Short-term source: role name → README matrix; long-term: backend returns
      `permissions` on `/profile/me`.
- [x] Shared enum/label maps (order, invoice, payment, stock, transfer, shipment,
      export statuses; 27 governorates; payment terms/methods) and EGP / `yyyy-MM-dd`
      formatters. Delete dependence on `MOCK_*` enum arrays in backend-backed modules.

**Status (implemented on this branch):** the foundation is in place and `ng build` +
`ng test` (20 specs) pass. Session data is memory-only: a hard reload intentionally signs
the user out, while an in-app refresh (401) keeps the session alive. The blob `download()`
helper and `If-Match` builder are ready; the invoice PDF/export endpoints that consume
them arrive in Sprint 7/8. Obsolete modules (projects, tasks, reports, automation,
notifications, audit, webhooks) keep their mock data until Sprint 9 removes them.

**Exit demo:** log in → correct name/role in the shell → hard reload → login screen
(memory-only session) → expire the token mid-session → one silent refresh → logout.
A guarded route shows 403. An invoice PDF and an export file download as blobs. Dates and
money render as `yyyy-MM-dd` / EGP.

**Out of scope:** any business screen rewrite.

---

### Sprint 1 — Identity & showrooms

**Branch:** `sprint/01-identity-showrooms`
**Goal:** administration is real: users, roles, warehouse access, and showrooms
(replacing the dead `/customers` module).
**Depends on:** Sprint 0

**Backlog**

- [x] **USR-01…06** Users list (paged/search), create (password required), edit
      (no email/password), delete, showroom select, warehouse access
      (`GET/PUT /users/{id}/warehouses`), force logout.
- [x] **ROL-01…04** Roles list/detail/create/edit/delete; permission catalogue
      (`GET /roles/permissions`) grouped as a module × action matrix; system roles
      read-only; Admin role not editable.
- [x] **SHW-01…05** Rename the `customers` module to `showrooms`; point the service at
      `/showrooms`; fields name/email/phone/address/city/country/taxId; search/sort;
      delete guard dialog showing `openOrders` / `unpaidInvoices` from 409
      `showroom_has_open_business`; showroom detail links to its orders/invoices.
- [x] Update navigation: remove "Customers", add "Showrooms".

**Exit demo:** an Admin creates a role with a subset of permissions, creates a
ShowroomUser bound to a showroom, and assigns warehouses; deleting a showroom with open
orders is blocked with counts; no request goes to `/customers`.

**Out of scope:** order/invoice screens.

---

### Sprint 2 — Catalog & HR

**Branch:** `sprint/02-catalog-hr`
**Goal:** products, categories, materials, departments and employees are real.
**Depends on:** Sprint 0

**Backlog**

- [x] **CAT-01…05** Products list with `minPrice`/`maxPrice`/`categoryId`/`materialId`,
      sort whitelist; full create/edit model (`reorderLevel`, dimensions, weight,
      material); SKU duplicate 409; detail; price history; soft delete.
- [x] Cost gating: hide cost column/input without `products.view-cost`; never send
      `costPrice` without it (backend rejects).
- [x] Clarify on the UI that `stockQuantity` = **available** (on-hand − reserved).
- [x] **CAT-06** Categories CRUD (name only; no product count).
- [x] **CAT-07** Materials list/create/update (no delete).
- [x] **HR-01** Departments CRUD.
- [x] **HR-02…05** Employees list/filter by department/position, create/edit/delete;
      salary column/field only with `employees.view-salary`; salary required on create.

**Exit demo:** InventoryManager creates a product with material, dimensions and reorder
level; price history shows the change; a user without `products.view-cost` sees no cost;
HR creates a department and an employee with salary, and an Accountant sees salary but
cannot edit employees.

**Out of scope:** stock quantities/transfers.

---

### Sprint 3 — Inventory

**Branch:** `sprint/03-inventory`
**Goal:** stock is a ledger in the portal, not an editable number.
**Depends on:** Sprint 2 (products)

**Backlog**

- [ ] **INV-01** Warehouses list/create/edit.
- [ ] **INV-02** Warehouse stock with quantity/reserved/available/reorder and
      `lowStock` filter.
- [ ] **INV-03** Adjust stock (`delta` + reason) with `products.adjust-stock`.
- [ ] **INV-04** Movement ledger with filters (`productId`, `type`, `referenceId`,
      `from`, `to`) and running `balanceAfter`.
- [ ] **INV-05…08** Transfers: create, receive, cancel, list/detail with status filter.
- [ ] **INV-09** Low stock list with `shortage`, warehouse filter.
- [ ] **INV-10** Reconciliation screen (balance vs ledger, reserved vs open orders).
- [ ] Remove `MOCK_PRODUCTS` from the stock adjustment screen.

**Exit demo:** adjust +10 and −3 with reasons; receive a transfer; cancel another and
see stock return; low-stock and reconciliation views render real data. No screen writes
a stock quantity directly.

**Out of scope:** purchase receipts (Sprint 4), order reservations (Sprint 5).

---

### Sprint 4 — Purchasing & shipping setup

**Branch:** `sprint/04-purchasing-shipping`
**Goal:** suppliers, purchase orders, carriers/rates/quotes and the awaiting-shipments
list are real.
**Depends on:** Sprints 2, 3

**Backlog**

- [ ] **PUR-01…03** Suppliers CRUD; payment terms from the enum; delete blocked with
      `in_use` when POs exist.
- [ ] **PUR-04…07** Purchase orders list/filter (status, supplier, dates), create with
      warehouse + lines (`unitCost`, `quantity`), edit pending, detail, status
      Pending → Received (stock in) / Cancelled; invalid transition handling.
- [ ] **SHP-01…02** Carriers list/create/edit; active flag; company-fleet row read-only;
      rates per governorate (`PUT/DELETE /carriers/{id}/rates/{governorate}`).
- [ ] **SHP-03** Shipping quote by governorate: options, availability reason, cheapest,
      prices only (never carrier phone).
- [ ] **SHP-04** Awaiting shipments list (no prices) for InventoryManager.
- [ ] Remove mock suppliers/purchasing list/detail/form components or rebuild them.

**Exit demo:** create a PO, receive it and see stock increase in the warehouse ledger;
add a carrier rate for Giza and get a quote with `cheapestCarrierId`; the awaiting list
shows confirmed orders without a shipment.

**Out of scope:** booking a shipment (Sprint 5); order lifecycle (Sprint 5).

---

### Sprint 5 — Sales orders & shipment booking

**Branch:** `sprint/05-sales-orders`
**Goal:** the full order lifecycle with correct stock reservation, discount approval,
concurrency and shipment booking.
**Depends on:** Sprints 3, 4

**Backlog**

- [ ] **ORD-01/02/10** Orders list/filter (`status`, `showroomId`, dates), detail,
      history. Remove `customerId`; use showroom naming.
- [ ] **ORD-03** Create order: showroom, warehouse, payment method, shipping address,
      **governorate** (27), lines (`productId`, `quantity`, discount **amount**),
      notes; render structured stock-shortage 409 per line.
- [ ] **ORD-04** Edit draft: payment method, address, governorate, notes + `If-Match`.
- [ ] **ORD-05…09** Submit (discount threshold → PendingApproval), approve, reject
      (reason), status moves (Preparing/Shipped/Delivered), cancel (reason).
      Derive available actions from status + permission + shipment presence.
- [ ] **ORD-11/12** Send `If-Match: "<version>"` on every mutation; handle 428 and
      409 `order_changed` with reload; render `allowedTransitions` from 409.
- [ ] **SHP-05/06** Book shipment (dialog from order detail, multiple vehicles, plate /
      driver phone) and view shipment (tracking, snapshotted prices).
- [ ] Remove `MOCK_ORDER_STATUSES`; delete the non-existent "delete order" action.

**Exit demo:** create an order with a >10% line discount → submit → PendingApproval →
approve → Preparing → book shipment → Shipped → Delivered. A second tab edits the same
order → clean 409 `order_changed`. Cancel releases stock and cancels the shipment.

**Out of scope:** online checkout (Sprint 6) and invoice creation (Sprint 7).

---

### Sprint 6 — Checkout (confirm and pay)

**Branch:** `sprint/06-checkout`
**Goal:** a showroom user or Sales can confirm an order, choose trucks and pay online.
**Depends on:** Sprint 5

**Backlog**

- [ ] **CHK-01** Start checkout from order: pick vehicles from the quote, send
      `If-Match`, handle `AwaitingPayment` vs `AwaitingApproval`.
- [ ] **CHK-02/03** Checkout panel: status, goods/shipping/total, vehicles, expiry
      countdown, `customerMessage`; open the Paymob URL; **poll `GET
      /orders/{id}/checkout` after return** (the redirect is not proof of payment).
- [ ] **CHK-04** Expiry state after 30 minutes (order cancelled, stock released).
- [ ] **CHK-05** Handle `not_checkoutable`, `governorate_missing`,
      `checkout_in_progress`, and 504 provider timeout ("no money was taken").
- [ ] **CHK-06** Approval stop: no payment link while `PendingApproval`; restart after
      approval.
- [ ] Show the latest checkout on the order detail.

**Exit demo:** in the Paymob sandbox, start a checkout, pay, and see the checkout become
Completed with a shipment + invoice. Start another and let it expire. Attempt a second
checkout while one is open → `checkout_in_progress`.

**Out of scope:** manual invoices and credit notes (Sprint 7).

---

### Sprint 7 — Invoicing

**Branch:** `sprint/07-invoicing`
**Goal:** complete finance: drafts, issue, from-order, payments, credit notes, PDF and
invoice online payment.
**Depends on:** Sprints 5, 6

**Backlog**

- [ ] **FIN-01/02** Invoice list/filter (`status`, `paymentStatus`, showroom, dates) and
      detail with lines, payments, credit notes, balances, `refundDue`, computed
      payment status.
- [ ] **FIN-03/04/05** Draft create/edit/delete; issue (`INV-yyyy-000001`, double click
      → 409); from-order for Shipped/Delivered.
- [ ] **FIN-06/07** Record payment (amount/method `Cash`/`CreditCard`/date/reference,
      never above balance); credit note (reason + per-line net, capped).
- [ ] **FIN-08/09** Invoice PDF download; online payment start → open URL → poll detail
      until the webhook is processed.
- [ ] Rewrite the invoice models (no `customerId`, no `paidAt`) and remove
      `MOCK_CUSTOMERS`, `MOCK_INVOICES`, `MOCK_PAYMENT_METHODS`, `MOCK_TAX_RATES`.
- [ ] Keep invoice `status` and `paymentStatus` as two separate badges.

**Exit demo:** create a draft with two lines and tax → issue → record a partial payment →
status PartiallyPaid → add a credit note → balance updates → download the PDF. An order
invoice total matches the checkout total to the piaster.

**Out of scope:** exports and refunds review (Sprint 8).

---

### Sprint 8 — Payments review & exports

**Branch:** `sprint/08-payments-exports`
**Goal:** accountants can clear money that needs a person and download Excel exports.
**Depends on:** Sprint 7

**Backlog**

- [ ] **PAY-01** Attention badge from `GET /payments/attention`.
- [ ] **PAY-02/03** Webhook events list/filter and detail (redacted payload, read-only).
- [ ] **PAY-04** Resolve a webhook event with a note.
- [ ] **PAY-05/06/07** Failed refunds list, retry, manual resolve with note.
- [ ] **FIN-11 / EXP-01** Start invoice export by year → poll job → download file;
      show Pending/Running/Completed/Failed, rows, size, error; owner-only, 409
      `export_not_ready`.
- [ ] Repurpose the mock "Webhooks" module into "Payments → Webhook events"; remove
      generic webhook endpoints/deliveries.

**Exit demo:** an accountant retries a failed refund and resolves another manually; a
webhook event that needs review is closed with a note; a 2026 invoice export completes
and downloads.

**Out of scope:** dashboard (Sprint 9).

---

### Sprint 9 — Dashboard & cleanup

**Branch:** `sprint/09-dashboard-cleanup`
**Goal:** the management dashboard is real and the template leftovers are gone.
**Depends on:** Sprints 1–8

**Backlog**

- [ ] **DSH-01…03** Dashboard from `GET /dashboard`: monthly net sales, top 10 products
      and showrooms, overdue count/amount, below-reorder count + items, `generatedAt`;
      zero-filled months; showroom-scoped for showroom users.
- [ ] Remove modules with no backend: Projects, Tasks, Automation, Audit, Reports
      (or move Reports to a backlog decision), and the generic Webhooks/Notifications
      screens.
- [ ] Delete `src/app/mock/mock-data.ts` and every `@mock` import; delete the `@mock`
      tsconfig path.
- [ ] Update `shell.ts` navigation to the target structure; remove mock counts.
- [ ] Update `README.md` with the real modules, roles and sprint history.

**Exit demo:** dashboard numbers match the API for Admin and for a showroom user;
`grep -r "@mock" src/app` returns nothing; navigation has no dead screens.

**Out of scope:** hardening (Sprint 10).

---

### Sprint 10 — Hardening & release

**Branch:** `sprint/10-hardening-release`
**Goal:** ship-ready quality across roles and environments.
**Depends on:** Sprint 9

**Backlog**

- [ ] Role-based smoke matrix: Admin, Manager, InventoryManager, Accountant, Sales,
      ShowroomUser, User — one happy path per role.
- [ ] Failure-path pass: 401/403/404/409/423/428/429/499/504, stock shortage, stale
      order, expired checkout, refund failure.
- [ ] Accessibility and keyboard pass on forms, dialogs and tables.
- [ ] Performance pass: list pages, dashboard, invoice detail; check bundle size.
- [ ] CI: `ng build` + tests; add a guard against new `@mock` imports.
- [ ] Environment/CORS confirmation; document Paymob sandbox and backend secrets.
- [ ] Release notes and rollback note per sprint.

**Exit demo:** full smoke script passes for all roles; production build is green;
no mock imports; docs updated.

---

## 4. Release milestones

| Milestone | After sprint | What is usable |
| --- | --- | --- |
| M1 — Foundation | 2 | Login/session, users, roles, showrooms, catalog, HR |
| M2 — Operations | 5 | Inventory, purchasing, shipping setup, full order lifecycle |
| M3 — Money | 8 | Checkout, invoicing, payments review, exports |
| M4 — Release | 10 | Dashboard, cleanup, hardening |

---

## 5. Scenario → sprint traceability

| Scenario IDs | Sprint |
| --- | --- |
| AUTH-01…06 | 0 (AUTH-06 UI in 1) |
| USR-01…06, ROL-01…04, SHW-01…05 | 1 |
| CAT-01…07, HR-01…05 | 2 |
| INV-01…10 | 3 |
| PUR-01…07, SHP-01…04 | 4 |
| ORD-01…12, SHP-05…06 | 5 |
| CHK-01…06 | 6 |
| FIN-01…10 | 7 |
| PAY-01…07, FIN-11, EXP-01 | 8 |
| DSH-01…03, NTF-01, WEB-01, AUD-01 | 9 |
| Cross-cutting hardening | 10 |

---

## 6. Risks and decisions to close before starting

1. **Permissions in `/profile/me`** — needed for true permission gating. Until then,
   Sprint 0 uses a role→permission map and the server 403 as the source of truth.
2. **Notifications** — the WhatsApp outbox has no read endpoint; Sprint 9 removes the
   mock screen unless the backend adds one.
3. **Reports** — no backend endpoints; Sprint 9 removes or defers them.
4. **Audit** — replace with order history + payment webhook events; no generic audit.
5. **Customers → Showrooms** — confirmed rename in Sprint 1.
6. **Bilingual UI** — decide before Sprint 1 so labels/i18n are not reworked later.
7. **API availability** — `http://localhost:5013` reachable and CORS allows
   `http://localhost:4200` before Sprint 0 exits.
