# ERP Portal — Backend-Aligned Working Scenarios

> Planning branch: `plan/backend-working-scenarios`
> Backend source of truth: [elsayedmohy/Erp.Api](https://github.com/elsayedmohy/Erp.Api) (`main`)
> Local OpenAPI (when the API runs): `http://localhost:5013/swagger`

This document maps the real backend (`ErpDashboard.Api`) to the Angular portal
(`ERP-Portal`), lists the user scenarios the portal must support, and records the
contract gaps found in the current frontend. It is a plan, not an implementation.

---

## 1. What the backend actually is

The API is the backend of **Damietta Woodworks**, a wholesale furniture factory that
sells to showrooms (المعارض) across Egypt. It is not a generic admin CRUD API. The
domain, roles and rules are fixed:

| Area | Backend module |
| --- | --- |
| Catalog | products, categories, materials, price history, cached catalog |
| Inventory | warehouses, stock ledger, reservations, transfers, low stock, reconciliation |
| Purchasing | suppliers, purchase orders |
| Sales | showrooms (المعارض), orders, status workflow, discount approval |
| Shipping | carriers (company + outside trucks), rates per governorate, quotes, shipments |
| Checkout | confirm order + choose trucks + pay online (invoice issued only after payment) |
| Invoicing | manual/from-order invoices, payments, credit notes, PDF |
| Online payments | Paymob intents, HMAC webhooks, automatic void/refund, review queue |
| Notifications | WhatsApp outbox (internal; no public read endpoints) |
| HR | departments, employees |
| Reporting | management dashboard, background Excel exports, weekly overdue reminders |

The frontend must follow these backend rules, not invent its own:

- **IDs are GUID strings**, not numbers.
- **Enums are serialized as strings** (`JsonStringEnumConverter`), except `PaymentMethod`
  which is stored as `int` but still **sent/received as a string** over JSON.
- **`DateOnly` is serialized as `yyyy-MM-dd`** (business dates are Cairo dates, never UTC).
- **Money is `decimal` with at most 2 decimals**; totals are rounded per line.
- **Lists are paged**: `PagedResult<T>` = `{ items, page, pageSize, total }`; `pageSize` max 100.
- **Errors are ProblemDetails** with `title`, `detail`, optional `errors` and optional `code`.
- **Order changes require `If-Match: "<version>"`**; missing → 428, stale → 409 `order_changed`.
- **Authorization is permission codes**, not role names. Admin has all codes.
- **Showroom users are row-filtered** to their own showroom (404 outside scope).

---

## 2. Contract cheat-sheet

Base URL: `http://localhost:5013/api` (already in `environment.development.ts`).

### Auth (`/api/auth`)

| Method | Route | Request | Response |
| --- | --- | --- | --- |
| POST | `/login` | `{ email, password }` | `{ accessToken, refreshToken, expiresAt }` |
| POST | `/refresh` | `{ refreshToken }` | `{ accessToken, refreshToken, expiresAt }` (rotated) |
| POST | `/logout` | `{ refreshToken }` | 204 |
| POST | `/revoke-all-sessions` | — | 204 |
| GET | `/profile/me` | — | `{ id, firstName, lastName, email, phoneNumber, role: { id, name } }` |

> **Critical mismatch:** the frontend expects `token`, the backend returns `accessToken`.
> Login and silent refresh are currently broken by this.

### Paging, sorting, search

Every list query extends `PageQuery`: `page`, `pageSize`, `search`, `sortBy`, `sortDir`.
`sortBy` is whitelisted per endpoint (see §6). `sortDir` is `asc` / `desc`.

### Role codes (exact)

`Admin`, `Manager`, `InventoryManager`, `Accountant`, `Sales`, `ShowroomUser`, `User`.

> The README's display labels ("Inventory Mgr", "Showroom User") are **not** the codes.

### Permission codes (exact, used in `[HasPermission]`)

```
users.read/write                      roles.read/write
showrooms.read/write/access-all       products.read/write/adjust-stock/view-cost
categories.read/write                 suppliers.read/write
purchase-orders.read/write/update-status
orders.read/create/write/update-status/approve-discount/checkout
invoices.read/write/pay/pay-online/export
warehouses.read/write/access-all      stock.reconcile
carriers.read/write                   shipments.read/book
shipping-quotes.read                  dashboard.read
departments.read/write                employees.read/write/view-salary
payments.webhooks.read                payments.resolve
```

### Order status machine

```
Draft ──submit──► Confirmed / PendingApproval (discount > threshold)
PendingApproval ──approve──► Confirmed
PendingApproval ──reject──► Cancelled
Confirmed ──► Preparing ──► Shipped ──► Delivered
Draft / Confirmed / Preparing ──► Cancelled
```

Invoice status is `Issued | Draft | Cancelled`. Payment status is **computed**:
`Due | PartiallyPaid | Paid | Overdue`.

---

## 3. Frontend audit (today)

| Module | Current source | Backend reality | Decision |
| --- | --- | --- | --- |
| `auth` | API call, wrong field | `/auth/login` returns `accessToken` | **Fix mapping** |
| `profile` | `/profile/me` | Matches | Keep + fix persistence |
| `users` | `/users` | Matches; missing showroom + warehouses | Extend |
| `roles` | `/roles` | Matches | Keep; add permission catalogue |
| `categories` | `/categories` | Matches | Keep |
| `products` | `/products` | Partial; missing material, dimensions, filters, history, cost gating | Extend |
| `orders` | `/orders` | Wrong fields (`customerId`), no warehouse/governorate/notes, no `If-Match`, delete does not exist | **Rewrite** |
| `invoices` | `/invoices` | Wrong models (customer, `paidAt`, methods), no payments/credit notes/PDF/online | **Rewrite** |
| `customers` | `/customers` (404) | Backend has **showrooms** | **Replace with Showrooms** |
| `suppliers` | mock | `/suppliers` exists | Wire |
| `purchasing` | mock | `/purchaseorders` exists | Wire |
| `employees` | mock | `/departments`, `/employees` exist | Wire |
| `dashboard` | mock | `/dashboard` exists | Wire |
| `reports` | mock | No backend endpoints | Defer / remove |
| `projects`, `tasks` | mock | No backend | **Remove** |
| `automation` | mock | No backend | **Remove** |
| `audit` | mock | No generic audit; order history + webhook events exist | Replace |
| `webhooks` | mock | Payment webhook events exist | Repurpose |
| `notifications` | mock | Outbox is internal; no read endpoints | Defer |

Mock imports still present in real modules:
`orders-list`, `products/stock-adjustment`, all 3 invoice files, users list/form,
profile, and the shell (notifications + current user).

### Concrete bugs to fix first

1. `AuthResponse.token` → backend sends `accessToken` (login + refresh).
2. `TokenService.setUser()` stores `user.toString()` → literally `"[object Object]"`,
   so `getUser()` returns `null` after a page reload and `roleGuard` fails.
3. `TokenRefreshService` reads `res.token`; must read `res.accessToken`.
4. `customers` calls a non-existent `/customers` endpoint.
5. `orders` sends `customerId`; backend requires `showroomId`, `warehouseId`,
   `shippingGovernorate` and `notes`.
6. No `If-Match` support in `ApiService` / `RequestOptions` (needed by every order mutation
   and checkout).
7. No permission-based UI gating. **Backend gap:** `/profile/me` does not return
   permissions, and non-admin roles cannot read `/roles/{id}` (needs `roles.read`).
   Either gate by role name for now, or ask the backend to add permissions to
   `/profile/me`.

---

## 4. Target navigation

| Group | Screens | Visible to (role) |
| --- | --- | --- |
| Overview | Dashboard | Admin, Manager |
| Sales | Showrooms, Orders, Checkout | Admin, Manager, Sales, ShowroomUser, User (read) |
| Inventory | Products, Categories, Materials, Warehouses, Stock, Transfers, Low stock, Reconciliation | Admin, Manager, InventoryManager |
| Purchasing | Suppliers, Purchase orders | Admin, Manager, InventoryManager |
| Shipping | Carriers & rates, Awaiting shipments, Quotes | Admin, Manager, InventoryManager, Sales |
| Finance | Invoices, Credit notes, Payments attention, Exports | Admin, Accountant; ShowroomUser (own invoices + pay online) |
| HR | Departments, Employees | Admin, Manager, Accountant (read) |
| Administration | Users, Roles | Admin |
| Removed | Projects, Tasks, Automation, Audit, generic Webhooks, Notifications | — |

Navigation should be **permission-driven** once permissions are available; until then,
use the role→permission matrix from the backend README plus a server-side 403 fallback.

---

## 5. Working scenario catalogue

Each scenario is ticket-ready: actor, endpoints, UI, rules and failure states.
IDs can be used as branch/task names.

### 5.1 Auth & session

| ID | Scenario | Actor | Flow |
| --- | --- | --- | --- |
| AUTH-01 | Sign in | anyone | `POST /auth/login` → store `accessToken`, `refreshToken`, `expiresAt`; then `GET /profile/me`; redirect to dashboard. Errors: 401 generic message, 423 account locked, 429 `rate_limited` + `Retry-After`. |
| AUTH-02 | Silent refresh | signed in | On 401 (not login/refresh), `POST /auth/refresh` with the current refresh token, replace both tokens, replay the failed request once. On failure clear session and go to login. Tokens rotate on every refresh. |
| AUTH-03 | Session bootstrap | signed in | On app start, if a token exists, load `/profile/me` before rendering the shell; persist the full user object as JSON (fix `toString`). |
| AUTH-04 | Log out | signed in | `POST /auth/logout { refreshToken }`, clear storage, redirect. |
| AUTH-05 | Revoke all sessions | signed in | `POST /auth/revoke-all-sessions`, then log out locally. |
| AUTH-06 | Admin force logout | Admin | `POST /users/{id}/logout-all` from the user row action. |

**Acceptance:** reload keeps the session; role and name survive reload; a refresh
rotates the token; a reused/stale refresh token logs the user out.

### 5.2 Identity

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| USR-01 | Browse users | `users.read` | `GET /users` paged/search (`firstName`, `lastName`, `email`), show role + showroom. |
| USR-02 | Create user | `users.write` | `POST /users` `{ firstName, lastName, email, roleId, password, showroomId? }`; password required on create. |
| USR-03 | Edit user | `users.write` | `PUT /users/{id}` `{ firstName, lastName, roleId, showroomId? }`; email/password not editable here. |
| USR-04 | Delete user | `users.write` | `DELETE /users/{id}`. |
| USR-05 | Warehouse access | `users.read/write` | `GET/PUT /users/{id}/warehouses` `{ warehouseIds }`; explain that `warehouses.access-all` bypasses it. |
| USR-06 | Force logout | `users.write` | `POST /users/{id}/logout-all`. |
| ROL-01 | Browse roles | `roles.read` | `GET /roles` paged/search; `GET /roles/{id}`. |
| ROL-02 | Permission catalogue | `roles.read` | `GET /roles/permissions` → string codes; group into a matrix (module × action). |
| ROL-03 | Create/edit role | `roles.write` | `POST/PUT /roles` `{ name, permissions }`; system roles can't be renamed/deleted and Admin can't be edited (show read-only state). |
| ROL-04 | Delete role | `roles.write` | `DELETE /roles/{id}`; blocked for system roles. |

### 5.3 Showrooms (replaces "Customers")

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| SHW-01 | Browse showrooms | `showrooms.read` | `GET /showrooms` paged/search (`name`, `email`, `phoneNumber`), sort `name`/`email`/`city`/`country`. |
| SHW-02 | Create / edit | `showrooms.write` | `POST/PUT /showrooms` `{ name, email?, phoneNumber, address, city, country, taxId }`; taxId/email unique → 409. |
| SHW-03 | Delete safely | `showrooms.write` | `DELETE /showrooms/{id}`; 409 `showroom_has_open_business` returns `openOrders` and `unpaidInvoices` — show them in the dialog. |
| SHW-04 | Showroom detail | `showrooms.read` | Profile card + links to its orders and invoices (filtered lists). |
| SHW-05 | Showroom user | `showrooms.access-all` missing | A showroom user only sees their own showroom; the list may return just that row. |

> The existing `customers` module already has the right shape (name/email/phone/address/
> city/country/taxId). Rename it to `showrooms` and point the service at `/showrooms`.

### 5.4 Catalog

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| CAT-01 | Browse products | `products.read` | `GET /products` paged; filters `minPrice`, `maxPrice`, `categoryId`, `materialId`; sort `name`/`sku`/`unitPrice`. `stockQuantity` is **available** (on-hand − reserved) across accessible warehouses. |
| CAT-02 | Product detail | `products.read` | `GET /products/{id}`; shows category and material; `costPrice` is `null` without `products.view-cost`. |
| CAT-03 | Create / edit | `products.write` | `POST/PUT /products`: `name`, `categoryId`, `sku`, `costPrice?`, `unitPrice`, `reorderLevel`, `lengthCm?`, `widthCm?`, `heightCm?`, `weightKg?`, `materialId?`; duplicate SKU → 409. Sending `costPrice` without `products.view-cost` is rejected — hide/disable the field. |
| CAT-04 | Price history | `products.read` | `GET /products/{id}/price-history` → old/new price + cost, who, when. |
| CAT-05 | Delete product | `products.write` | Soft delete. |
| CAT-06 | Categories | `categories.read/write` | `GET/POST/PUT/DELETE /categories` `{ name }`, paged/search, sort `name`. No product count field. |
| CAT-07 | Materials | `products.read/write` | `GET /materials`; `POST/PUT /materials` `{ name }`. No delete endpoint. |

**UI rule:** hide cost columns and the cost input unless the user has
`products.view-cost`; the API already nulls cost, so never infer it.

### 5.5 Inventory

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| INV-01 | Warehouses | `warehouses.read/write` | `GET/POST/PUT /warehouses` `{ code, name }`, sort `code`/`name`. |
| INV-02 | Warehouse stock | `products.read` | `GET /warehouses/{id}/stock`; filter `lowStock`; sort `name`/`sku`/`quantity`; columns quantity, reserved, available, reorder. |
| INV-03 | Adjust stock | `products.adjust-stock` | `POST /warehouses/{id}/stock/adjust` `{ productId, delta, reason }` (delta may be negative); reason required. |
| INV-04 | Movement ledger | `warehouses.read` | `GET /warehouses/{id}/movements`; filters `productId`, `type`, `referenceId`, `from`, `to`; show running `balanceAfter`. |
| INV-05 | Create transfer | `products.adjust-stock` | `POST /stock/transfers` `{ fromWarehouseId, toWarehouseId, reason, lines:[{productId,quantity}] }`. |
| INV-06 | Receive transfer | `products.adjust-stock` | `POST /stock/transfers/{id}/receive`. |
| INV-07 | Cancel transfer | `products.adjust-stock` | `POST /stock/transfers/{id}/cancel` `{ reason }`. |
| INV-08 | Browse transfers | `warehouses.read` | `GET /stock/transfers`; filters `status`, `warehouseId`; `GET /stock/transfers/{id}`. |
| INV-09 | Low stock | `products.read` | `GET /stock/low`; optional `warehouseId`; sort `shortage`/`sku`/`warehouse`; show shortage. |
| INV-10 | Reconciliation | `stock.reconcile` | `GET /stock/reconciliation` → balance vs ledger mismatches + reservation mismatches; read-only diagnostic screen. |

**UI rule:** never offer a direct quantity edit. Stock only changes through adjust,
transfers, purchase receipts, order reservations and shipping.

### 5.6 Purchasing

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| PUR-01 | Browse suppliers | `suppliers.read` | `GET /suppliers` paged/search (`name`, `contactName`, `email`, `phone`), sort `name`/`contactName`/`email`/`phone`/`paymentTerms`. |
| PUR-02 | Create / edit supplier | `suppliers.write` | `POST/PUT /suppliers` `{ name, contactName, email, phone, paymentTerms }`; `PaymentTerms` is one of `DueOnReceipt`, `CashOnDelivery`, `Prepaid`. |
| PUR-03 | Delete supplier | `suppliers.write` | 409 `in_use` when purchase orders exist. |
| PUR-04 | Browse purchase orders | `purchase-orders.read` | `GET /purchaseorders`; filters `status`, `supplierId`, `from`, `to`; sort `orderDate`/`expectedDelivery`/`totalAmount`/`status`. |
| PUR-05 | Create purchase order | `purchase-orders.write` | `POST /purchaseorders` `{ supplierId, warehouseId, lines:[{productId, unitCost, quantity}], orderDate?, expectedDelivery }`. |
| PUR-06 | Edit purchase order | `purchase-orders.write` | `PUT /purchaseorders/{id}` `{ expectedDelivery, lines }` (pending only). |
| PUR-07 | Receive / cancel | `purchase-orders.update-status` | `PATCH /purchaseorders/{id}/status` `{ status }`; only `Pending → Received` (stock enters) or `Pending → Cancelled`; otherwise 409 `invalid_transition`. |

### 5.7 Sales orders

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| ORD-01 | Browse orders | `orders.read` | `GET /orders`; filters `status`, `showroomId`, `from`, `to`; sort `orderDate`/`totalAmount`/`status`; showroom users see only their own. |
| ORD-02 | Order detail | `orders.read` | `GET /orders/{id}` → version, showroom, warehouse, invoice id, governorate, notes, lines (product name/SKU/unit price/discount). |
| ORD-03 | Create order | `orders.create` | `POST /orders` `{ showroomId, warehouseId, paymentMethod, shippingAddress, shippingGovernorate, lines:[{productId,quantity,discount}], notes? }`. Stock is reserved immediately; shortage → 409 with per-line `{productName, requested, available}`. |
| ORD-04 | Edit draft | `orders.write` + `If-Match` | `PUT /orders/{id}` `{ paymentMethod, shippingAddress, shippingGovernorate, notes? }` (header/address/governorate/notes only). |
| ORD-05 | Submit | `orders.create` + `If-Match` | `POST /orders/{id}/submit`. If any line discount exceeds the approval threshold → `PendingApproval`; otherwise `Confirmed`. |
| ORD-06 | Approve discount | `orders.approve-discount` + `If-Match` | `POST /orders/{id}/approve`. |
| ORD-07 | Reject discount | `orders.approve-discount` + `If-Match` | `POST /orders/{id}/reject` `{ reason }`; stock is released. |
| ORD-08 | Move status | `orders.update-status` + `If-Match` | `PATCH /orders/{id}/status` `{ status }` for `Preparing` / `Shipped` / `Delivered`. `Shipped` without a booked shipment → 409 `shipment_required`. |
| ORD-09 | Cancel | `orders.write` + `If-Match` | `POST /orders/{id}/cancel` `{ reason }`; releases stock and cancels the shipment. |
| ORD-10 | History | `orders.read` | `GET /orders/{id}/history` → from/to status, who, when, reason. |
| ORD-11 | Concurrency | — | Keep `version` from every response; send `If-Match: "<version>"`. Map 428 → "reload the order", 409 `order_changed` → reload and show a diff/retry prompt. Never auto-overwrite. |
| ORD-12 | Invalid move | — | 409 `invalid_transition` includes `currentStatus` and `allowedTransitions`; render only allowed actions. |

**UI rules:** action buttons are derived from status + permissions + shipment presence;
there is no "delete order" — use cancel. Governorate is a dropdown of the 27 enum
values. Discount is per line, in EGP, not a percent (the order line stores an amount).

### 5.8 Shipping

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| SHP-01 | Carriers | `carriers.read/write` | `GET/POST/PUT /carriers` `{ name, phone, notes?, isActive }`; company fleet is a fixed row (`isCompanyFleet`), never deleted. |
| SHP-02 | Carrier rates | `carriers.write` | `PUT /carriers/{id}/rates/{governorate}` `{ vehiclePrice }`; `DELETE` to remove. One price per vehicle per governorate. |
| SHP-03 | Shipping quote | `shipping-quotes.read` | `GET /shipping-quotes?governorate=Giza` → options `{ carrierId, carrierName, isCompanyFleet, available, vehiclePrice, unavailableReason }`, `cheapestCarrierId`. Show price only, never carrier phone. |
| SHP-04 | Awaiting shipments | `shipments.book` | `GET /shipments/awaiting` → orders ready to ship, no prices (for InventoryManager). |
| SHP-05 | Book shipment | `shipments.book` | `POST /orders/{id}/shipment` `{ vehicles:[{carrierId, plateNumber?, driverPhone?}] }`; allowed for Confirmed/Preparing with a governorate; 409 `already_booked` / `not_bookable` / `governorate_missing`. |
| SHP-06 | View shipment | `shipments.read` | `GET /orders/{id}/shipment` → tracking `SHP-yyyy-000001`, vehicles with snapshotted carrier name + price, total cost, status. |

**UI rule:** the shipment is booked from the order detail (dialog). Prices come from the
quote and are snapshotted at booking; don't recompute them client-side.

### 5.9 Checkout (confirm and pay)

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| CHK-01 | Start checkout | `orders.checkout` + `If-Match` | `POST /orders/{id}/checkout` `{ vehicles:[{carrierId}] }`. Draft is submitted first; result is `{ outcome: "AwaitingPayment" \| "AwaitingApproval", orderVersion, checkout }`. |
| CHK-02 | Payment redirect | `orders.checkout` | Open `checkoutUrl` in the Paymob page. The redirect back is **not proof of payment**. |
| CHK-03 | Checkout status | `orders.read` | `GET /orders/{id}/checkout` → status, goods/shipping/total, vehicles, URL while open, `expiresAt`, `customerMessage`. Poll every few seconds after returning until `Completed` / `Expired` / `Failed`. |
| CHK-04 | Expiry | system | 30 minutes unpaid → order cancelled, stock released, checkout `Expired`. Show a countdown and an "expired" state. |
| CHK-05 | Failure modes | — | 409 `not_checkoutable`, `governorate_missing`, `checkout_in_progress`; 504 provider timeout (no money taken). After a business failure the backend compensates and refunds automatically; show `customerMessage`. |
| CHK-06 | Approval stop | — | If the draft needed discount approval, checkout returns `AwaitingApproval` with no payment link; start again after approval. |

### 5.10 Invoicing

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| FIN-01 | Browse invoices | `invoices.read` | `GET /invoices`; filters `status` (`Issued`, `Draft`, `Cancelled`), `paymentStatus`, `showroomId`, `from`, `to`; sort `invoiceDate`/`dueDate`/`totalAmount`/`status`/`number`. |
| FIN-02 | Invoice detail | `invoices.read` | `GET /invoices/{id}` → lines, payments, credit notes, subtotal, discount, tax, total, paid, credited, balance, refundDue, computed paymentStatus. |
| FIN-03 | Create draft | `invoices.write` | `POST /invoices` `{ showroomId, invoiceDate?, dueDate?, lines:[{productId?, description, quantity, unitPrice, taxRate?, discount?}] }`. |
| FIN-04 | Edit / delete draft | `invoices.write` | `PUT /invoices/{id}`, `DELETE /invoices/{id}` (drafts only). |
| FIN-05 | Issue | `invoices.write` | `PATCH /invoices/{id}/issue` → takes `INV-yyyy-000001`; a double click → 409 `invalid_transition`. |
| FIN-06 | Invoice from order | `invoices.write` | `POST /invoices/from-order/{orderId}` for Shipped/Delivered orders; shipping vehicles become 0%-tax lines. |
| FIN-07 | Record payment | `invoices.pay` | `POST /invoices/{id}/payments` `{ amount, method: Cash \| CreditCard, paymentDate?, reference? }`; never above balance. |
| FIN-08 | Credit note | `invoices.write` | `POST /invoices/{id}/credit-notes` `{ reason, lines:[{invoiceLineId, netAmount}] }`; capped at each line's remaining net; number `CN-…`. |
| FIN-09 | PDF | `invoices.read` | `GET /invoices/{id}/pdf` → Blob download. |
| FIN-10 | Pay online | `invoices.pay-online` | `POST /invoices/{id}/online-payments` → `{ attemptId, checkoutUrl, amount, currency }`; open the URL, then poll the invoice detail until the webhook is processed. |
| FIN-11 | Exports | `invoices.export` | `POST /exports/invoices { year }` → 202 + `Location`; `GET /exports/{id}` until `Completed`; then `GET /exports/{id}/file`. Owner only; 409 `export_not_ready`. |

**UI rules:** money fields use `EGP` and 2 decimals; tax/discount entered as numbers,
not strings; line total is computed by the server but the form may preview it. `Total`
is authoritative from the API. Show `paymentStatus` as a badge separate from
`status`.

### 5.11 Payments that need a person

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| PAY-01 | Attention badge | `payments.resolve` | `GET /payments/attention` → `{ refundsFailed, webhookEventsToReview }`. |
| PAY-02 | Webhook events | `payments.webhooks.read` | `GET /payments/webhook-events`; filters `status`, `signatureValid`, `invoiceId`, `attemptId`, `from`, `to`; sort `receivedAt`/`status`/`processingAttempts`. |
| PAY-03 | Event detail | `payments.webhooks.read` | `GET /payments/webhook-events/{id}`; payload is **redacted** (no names/emails/phones/tokens) — display as read-only JSON. |
| PAY-04 | Resolve event | `payments.resolve` | `POST /payments/webhook-events/{id}/resolve` `{ note }`; only events needing review; 409 `invalid_transition`. |
| PAY-05 | Failed refunds | `payments.resolve` | `GET /payments/refunds?status=RefundFailed`; sort `paidAt`/`amount`. |
| PAY-06 | Retry refund | `payments.resolve` | `POST /payments/refunds/{id}/retry`; backend checks the provider first, so a partial refund is never sent twice. |
| PAY-07 | Resolve manually | `payments.resolve` | `POST /payments/refunds/{id}/resolve` `{ note }` → `RefundedManually`; note is stored, never logged. |

### 5.12 Dashboard

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| DSH-01 | Load dashboard | `dashboard.read` | `GET /dashboard` → `generatedAt`, `from`/`to` (last 12 months, Cairo), `monthlySales`, `topProducts` (10), `topShowrooms` (10), `overdue` `{count, amount}`, `belowReorderLevel` `{count, items}`. |
| DSH-02 | Scope | — | Users with `showrooms.access-all` get all data (cached 60 s); showroom users get their own, uncached. |
| DSH-03 | Empty states | — | All months are present (0 when nothing sold); show zero states, not gaps. |

The existing dashboard is mock-driven and has the wrong shape; rewrite against
`DashboardResponse`.

### 5.13 HR

| ID | Scenario | Permission | Endpoints / rules |
| --- | --- | --- | --- |
| HR-01 | Departments | `departments.read/write` | `GET/POST/PUT/DELETE /departments` `{ name }`, paged/search, sort `name`. |
| HR-02 | Browse employees | `employees.read` | `GET /employees`; filters `departmentId`, `position`; sort `firstName`/`lastName`/`email`/`phoneNumber`/`position`/`hireDate`. |
| HR-03 | Create / edit employee | `employees.write` | `POST /employees` and `PUT /employees/{id}`; email required on create, not editable on update. Salary is required on create and rejected on write without `employees.view-salary`. |
| HR-04 | Salary visibility | `employees.view-salary` | `salary` is `null` without the permission; hide the column/field. |
| HR-05 | Delete employee | `employees.write` | Soft delete (archived). |

### 5.14 Notifications, reminders, exports (backend workers)

| ID | Scenario | Frontend action |
| --- | --- | --- |
| NTF-01 | WhatsApp outbox | **No public endpoint.** Do not fake it. Defer until the backend exposes a read model. |
| NTF-02 | Weekly overdue reminders | Backend-only (Sunday 10:00 Cairo). No UI required; mention in docs. |
| EXP-01 | Export job progress | Poll the export job; show Pending/Running/Completed/Failed, row count, file size, error. |
| WEB-01 | Generic webhooks UI | Not a backend feature. Remove; replace with **Payments → Webhook events**. |
| AUD-01 | Audit log UI | Not a backend feature. Replace with order history and payment webhook events. |

---

## 6. Cross-cutting frontend work

These are prerequisites that unblock most scenarios.

1. **Fix auth contract** — `accessToken`, `expiresAt`, refresh rotation, correct user
   persistence (JSON, not `toString`).
2. **Extend `ApiService`** — support custom headers (`If-Match`, `Accept`) and blob
   responses; keep `HttpParams` handling. Add a small `download()` helper.
3. **Error handling** — normalize ProblemDetails: `detail`, `title`, `errors`, `code`,
   `correlationId`; specific UX for 401/403/404/409/423/428/429/499/504; show
   `Retry-After` on 429 and a "payment unavailable, no money taken" message on 504.
4. **Permission model** — add a `PermissionService` + `*hasPermission` directive.
   Short term: derive from role name using the README matrix. Long term (backend ask):
   return `permissions` from `/profile/me`.
5. **Date & money formatting** — `DateOnly` as `yyyy-MM-dd` without timezone shifts;
   money in EGP with 2 decimals; Cairo business dates in labels.
6. **Paging/sorting** — one `PageQuery` model per endpoint; only send whitelisted
   `sortBy` keys (§6 table below); reset to page 1 when filters change.
7. **If-Match concurrency** — store `version` on order models, send the header on every
   mutation, and handle 428/409 `order_changed` with a reload prompt.
8. **Enum dropdowns** — generate from the exact backend enums (governorates 27,
   order/invoice/payment/stock/transfer/shipment/export statuses, payment terms,
   payment methods), not from mock lists.
9. **Showroom scoping** — never assume a showroom filter is needed client-side; the API
   already scopes. Handle 404 as "not in your scope".
10. **Role-aware navigation** — hide groups/screens by permission; guard routes; show a
    403 page for direct URL access.
11. **Remove mock data** — delete `src/app/mock` and all `@mock` imports once each module
    is wired; the shell must use the real profile and stop using mock notifications.
12. **Download UX** — PDF and Excel responses are binary; use `responseType: 'blob'` and
    filename from `Content-Disposition`.

### Whitelisted `sortBy` values (verified in backend)

| Endpoint | Keys |
| --- | --- |
| products | `name`, `sku`, `unitPrice` |
| categories / departments / roles | `name` |
| warehouses | `code`, `name` |
| warehouse stock | `name`, `sku`, `quantity` |
| low stock | `shortage`, `sku`, `warehouse` |
| suppliers | `name`, `contactName`, `email`, `phone`, `paymentTerms` |
| purchase orders | `orderDate`, `expectedDelivery`, `totalAmount`, `status` |
| orders | `orderDate`, `totalAmount`, `status` |
| invoices | `invoiceDate`, `dueDate`, `totalAmount`, `status`, `number` |
| users | `firstName`, `lastName`, `email` |
| employees | `firstName`, `lastName`, `email`, `phoneNumber`, `position`, `hireDate` |
| showrooms | `name`, `email`, `city`, `country` |
| webhook events | `receivedAt`, `status`, `processingAttempts` |
| refunds | `paidAt`, `amount` |

---

## 7. Delivery phases

### Phase 0 — Contract foundation (blocker for everything)

- Fix login/refresh field names and token persistence.
- `ApiService`: headers + blob download.
- ProblemDetails normalizer + error codes.
- Profile bootstrap, real user in shell, remove mock user/notifications.
- Permission service (role-based fallback) + route guard.
- Shared enum/label/formatters (governorates, statuses, EGP, dates).

**Done when:** login → reload → still signed in; a 401 refresh works; a 403 is shown
as a friendly 403 page; a binary download works.

### Phase 1 — Master data

- Showrooms (replace customers).
- Products (+ materials, filters, price history, cost gating).
- Categories, warehouses, suppliers.
- Users (showroom + warehouse assignment), roles + permission matrix.
- HR departments + employees.

**Done when:** every master list uses the API with paging/search/sort; no `@mock` imports
in these modules; create/edit/delete round-trips against the backend.

### Phase 2 — Inventory & purchasing

- Warehouse stock, adjustments, movements.
- Transfers (create/receive/cancel/list/detail).
- Low stock, reconciliation.
- Purchase orders (create/edit/status).

**Done when:** stock can only change through the approved actions; low-stock and
reconciliation views render; a purchase order receipt updates stock.

### Phase 3 — Sales, shipping & checkout

- Orders: create/edit/submit/approve/reject/status/cancel/history with `If-Match`.
- Carriers, rates, quotes.
- Awaiting shipments + booking.
- Checkout: start, redirect, poll, expiry, approval stop, failure states.

**Done when:** two tabs editing the same order produce a clean 409 `order_changed`; an
order can go Draft → Confirmed → Preparing → Shipped → Delivered; a checkout can be
paid in the Paymob sandbox and the invoice appears after the webhook.

### Phase 4 — Finance

- Invoices: draft/issue/from-order/payments/credit notes/PDF/online.
- Exports with polling.
- Payments attention: webhook events, failed refunds, retry/resolve.

**Done when:** an invoice issued from an order matches the checkout total; a payment
never exceeds the balance; a refund failure can be retried or resolved with a note.

### Phase 5 — Dashboard & cleanup

- Dashboard against `/dashboard`.
- Remove projects, tasks, automation, audit, generic webhooks, reports.
- Remove `src/app/mock` and all `@mock` imports.
- Update README with the real navigation and roles.

---

## 8. Open questions / backend asks

1. **Permissions in `/profile/me`** — needed for client-side gating for non-admin
   roles. Proposed: add `permissions: string[]` to `ProfileResponse` (or a
   `/profile/me/permissions` endpoint readable by any signed-in user).
2. **Notifications read model** — the outbox has no endpoint. Do we need a portal view
   (sent/skipped/failed), or is WhatsApp-only acceptable?
3. **Reports** — the current Reports screens have no backend. Should they be removed,
   or should we add backend endpoints (sales by month, invoice aging, inventory)?
4. **Audit** — replace the mock audit page with order history + webhook events, or add a
   real audit trail in the backend?
5. **Customers vs Showrooms** — confirm that "Customers" in the portal should be renamed
   "Showrooms" everywhere (the backend has no customers).
6. **Arabic/English** — the domain is Arabic-first (المعارض). Should the portal be
   bilingual from the start, or English-only for now?
7. **Environment** — confirm the API is reachable at `http://localhost:5013` during
   development and that CORS allows `http://localhost:4200`.

---

## 9. Definition of done for every scenario

- Uses only documented endpoints; no mock data.
- Handles loading, empty, error and forbidden states.
- Respects permissions and row-level scope.
- Sends `If-Match` on order mutations and handles 428/409.
- Formats dates (`yyyy-MM-dd`, Cairo) and money (EGP, 2 decimals) consistently.
- Has a unit/integration test at the service level where practical, and a manual
  happy-path + failure-path check in the PR.
