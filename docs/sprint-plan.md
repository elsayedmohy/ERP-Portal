# ERP Portal: delivery plan in phases

> Replaces the 11-sprint plan. Based on the investigation of both projects on 2026-12-22.
> Scenario and contract reference: [`backend-working-scenarios.md`](./backend-working-scenarios.md)
> (scenario IDs such as **FIN-06** below point there).
> Backend: [elsayedmohy/Erp.Api](https://github.com/elsayedmohy/Erp.Api), local Swagger at `http://localhost:5013/swagger`

## 1. Where the project stands

The backend covers everything the portal needs. The work left is in the portal and in deployment,
plus a few small backend items (section 7).

| Phase | Goal | Status |
| --- | --- | --- |
| 0. Foundation to checkout | Old sprints 0–6 on the real API | Merged |
| 1. Bug fixes | Fix what the investigation found in sprints 0–6 | Merged in both projects |
| 2. Invoicing | Invoices, payments, credit notes, PDF, pay online | Merged in both projects |
| 3. Payments review and exports | Failed refunds, webhook events, Excel export | Merged |
| 4. Dashboard and cleanup | Real dashboard, no fake data anywhere | Merged |
| 5. Release | Portal deployed, CI, checks for every role | Built, not merged. The Paymob sandbox payment is still to do |

```mermaid
flowchart LR
    P1[1 Bug fixes] --> P2[2 Invoicing]
    P2 --> P3[3 Payments and exports]
    P2 --> P4[4 Dashboard and cleanup]
    P3 --> P5[5 Release]
    P4 --> P5
```

Phases 3 and 4 do not depend on each other. Both edit `shell.ts` and `app.routes.ts`, so expect a
small merge conflict if they run at the same time.

No screen shows mock data any more.

## 2. How to work

- One branch per phase part, cut from an up-to-date `main`: `phase/2a-invoices-read`, `phase/2b-invoice-drafts`, …
- One PR per part, squash-merged. Each part can be released on its own.
- When a part needs a backend change, merge and deploy the backend first.
- The local branches `sprint/07` to `sprint/10` hold only an old planning commit. Do not build on them.

**Done means:**

- No `@mock` import in the modules the part touched.
- Loading, empty, error and no-permission states exist.
- Buttons and routes check the same permission as the endpoint they call.
- Order changes send `If-Match` and handle 428 and 409 `order_changed`.
- Money uses the `money` pipe; dates use `dateTime` or `formatDate`.
- New logic has a test, and `ng build` and `ng test` pass.
- The happy path and one failure were clicked through against a running API.

**Reuse these instead of writing new ones:**

| Need | Use |
| --- | --- |
| Pick a product, showroom or supplier | `RemoteSelect` (searches the server; never load `pageSize: 100` for these) |
| Show names for ids in a list | `lookup()` |
| List page with paging and errors | `listState()` and `DataTable` |
| Create or edit form | `entityForm()` |
| Ask for a reason or note | `ReasonDialog` |
| Download a file | `ApiService.download()` |
| Status labels | `shared/data/labels.ts` (invoice, payment, refund, webhook and export labels already exist) |

## 3. Phase 1: bug fixes

**Branch:** `fix/phase-1` in both projects. Merge and deploy the **backend first**: until it returns
permissions, users with a custom role see an empty menu.

- [x] Checkout and shipment booking can no longer cancel a paid order (backend and portal)
- [x] A failed checkout no longer claims that no money was taken
- [x] Creating and editing purchase orders works (dates were sent and read in the wrong format)
- [x] Production builds call `/api` instead of `localhost:5013`
- [x] Permissions come from `GET /profile/me`, so custom roles work
- [x] Inventory managers can book shipments from the awaiting list
- [x] Product, showroom and supplier dropdowns search the server
- [x] Each role lands on a page it may open
- [x] Guards, transfer actions, dialogs, dates, money and wording fixes
- [x] The new-order form no longer resets when a product is picked
- [x] Merge both PRs
- [x] Click through a failed checkout, and the hidden checkout and booking buttons

## 4. Phase 2: invoicing

**Goal:** an accountant can bill and settle everything; a showroom can see and pay its own invoices.
**Needs:** phase 1.

### 2a. Read (FIN-01, FIN-02, FIN-09)

- [x] Rewrite `invoices/data/models.ts` and the service to match the API. Today they have `paidAt` and
      `paymentMethod`, which do not exist, and lack number, paid, credited, balance, refund due,
      payments and credit notes.
- [x] List with filters: status, payment status, showroom, dates; search by invoice number.
- [x] Detail with lines, payments, credit notes and balances. Status and payment status are two badges.
- [x] PDF download.
- [x] Order detail shows the invoice number, not its id.
- [x] Backend: `GET /invoices` now applies the `status` filter; it accepted it and ignored it.
- [x] The mock invoice form is gone, with `LineItemsEditor` and the product picker only it used. 2b adds the real one.

### 2b. Drafts and issuing (FIN-03 to FIN-06)

- [x] New form, routes and "New invoice" button: create, edit and delete drafts; issue with a confirmation.
- [x] "Create invoice" on shipped and delivered orders that have none.
- [x] Hide edit, delete and issue on invoices that came from an order: the API refuses them.

### 2c. Settling (FIN-07, FIN-08)

- [x] Record payment: Cash or CreditCard only, at most the balance, dated from the invoice date to today.
- [x] Credit note: reason and a net amount per line. The API does not return how much of each line is
      left to credit, so show its error on the line (`lines[0].netAmount`: "Only 120.00 of this line can
      still be credited"). `applyServerErrors` now finds line fields in every form.

### 2d. Pay online and the showroom user (FIN-10)

- [x] "Pay online" for `invoices.pay-online`: open the payment page, then poll the invoice until it is paid.
- [x] Public `/payment-result` page, outside the login guard: "Payment submitted, go back to your order or
      invoice". The return from Paymob opens without a session, and is **not** proof of payment. Set it
      as `Payments:Paymob:RedirectionUrl` in each environment (phase 5a).
- [x] Order detail for a showroom user: no link to the showroom page (they get a 403) and no
      "Book a shipment" notice, which is not theirs to act on.

### Found and fixed on the way

- [x] An order paid at checkout cannot be cancelled until its invoice is fully credited (backend and portal).
      A payment and a cancellation at the same moment can no longer leave a cancelled order with a paid invoice.
- [x] Field error messages never appeared in any form, only the red border. `FieldError` now follows the form.
- [x] A server error on one field blocked the form after the fix was made in another field.

**Finished when:** a draft with two lines is issued, partly paid, credited and downloaded as PDF with
balances matching the API at every step; and a paid checkout order shows an invoice equal to the
checkout total.

## 5. Phase 3: payments review and exports

**Goal:** accountants clear the payments that need a person, and download yearly exports.
**Needs:** phase 2 (links to invoices). 3a and 3b can be separate PRs.

### 3a. Payments that need a person (PAY-01 to PAY-07)

- [x] Counts next to Refunds and Webhook events in the Finance menu, from `GET /payments/attention`. They
      refresh when the user opens a page, not on a timer, which would keep an idle session signed in.
- [x] Refunds list (failed ones by default) with retry, and resolve by hand with a note.
- [x] Webhook events list and detail. The payload is already redacted: show it read-only. Search matches a
      full transaction id only.
- [x] Resolve an event with a note, for `NeedsReview` and `Failed` only.
- [x] On 409 `invalid_transition`, reload: someone else handled it first.
- [x] Delete the mock Webhooks module.

### 3b. Excel export (FIN-11, EXP-01)

- [x] Start an export by year, poll it, show rows, size or error, then download.
- [x] There is no endpoint that lists past exports, so the page only knows the export it started. Say so on
      the page: leaving it means starting again.

### Found and fixed on the way

- [x] The confirm button of the reason dialog (cancel order, reject order) had no button look: it used an
      appearance name that Taiga UI does not have.

**Finished when:** a failed refund is retried and another is resolved with a note, the badge drops, and a
yearly export downloads and opens.

## 6. Phase 4: dashboard and cleanup

**Goal:** nothing in the portal is fake.
**Needs:** phase 2. Deleting the mock file also needs 3a, which replaces the mock webhooks.

### 4a. Dashboard (DSH-01 to DSH-03)

- [x] Rebuild on `GET /dashboard`: 12 months of net sales, top 10 products and showrooms, overdue count
      and amount, items below reorder level, and the time the figures were generated.

### 4b. Cleanup

- [x] Remove Projects, Tasks, Automation, Audit, Reports and Notifications: modules, routes, menu entries,
      the bell and "Notification preferences".
- [x] Remove unused code: `roleGuard`,
      `modules/constants.ts`, `core/models.ts`, `listSummery`, `placeholderPage`, and `ConfirmDialog` once
      nothing uses it.
- [x] Merge the duplicate warehouses service (`users/data`) and materials service (`products/data`).
- [x] Delete `src/app/mock` and the `@mock` path in `tsconfig.json`.

- [x] Also removed, because only the mock screens used them: the `@taiga-ui/addon-charts` package, the
      table's progress column, and the trend on `StatCard`.

**Finished when:** `grep -r "@mock" src` finds nothing, every menu entry opens a real screen, and the
dashboard matches the API.

## 7. Phase 5: release

**Goal:** the portal and API run together on one domain, checked for every role.
**Needs:** phases 3 and 4.

### 5a. Deployment (backend repository, `deploy/`)

- [x] Build the portal into the nginx image: `/` serves the app and falls back to `index.html`; `/api` and
      `/health` go to the API. Today nginx sends everything to the API.
- [x] Do not cache `index.html`; cache the hashed files for a long time.
- [x] Add security headers for the portal pages, with a content policy that allows its own scripts and styles.
- [x] Pass the Paymob and WhatsApp settings in `compose.prod.yaml`, with `RedirectionUrl` set to
      `https://<host>/payment-result`. It passes none, so online payment is off
      in production. `Payments:Paymob:ApiKey` is required too, but missing from the README table.
- [x] Update `smoke.sh`: `/swagger/...` will return the portal page with status 200, which the script reports
      as "swagger is exposed". Check the content instead, and check that `/` serves the portal.

### 5b. Quality

- [x] Portal CI: build and tests.
- [x] Tests for order actions, checkout states, and invoice payments and credit notes.
- [x] One happy path for each role: Admin, Manager, InventoryManager, Accountant, Sales, ShowroomUser, User,
      and one custom role.
- [x] Failures: 401, 403, 404, 409, 423, 429, 504, stock shortage, stale order, expired checkout.
- [ ] A real payment in the Paymob sandbox: paid, declined, expired, and refunded. Needs the Paymob test keys and
      a public address for the webhook; the steps are in the backend README, "Turn on online payments". The
      same flows pass against a local stand-in.
- [x] Keyboard and screen reader pass on forms, dialogs and tables.
- [x] Replace the default Angular README with setup, roles and deployment.

### Found and fixed on the way

- [x] Nobody could give a user access to a warehouse: the checkbox was always disabled, yet the page said
      "Warehouse access updated". Without that access a Sales user cannot create an order.
- [x] The new-order form now says when the user has no warehouse yet, instead of an empty list.
- [x] Every page had the same browser title, field errors were not read out, and there was no way past the menu
      with the keyboard.
- [x] Supplier, transfer and carrier rate forms showed errors next to the field instead of under it.
- [x] An empty sign-in did nothing. "Remember me" is gone: it never had an effect.
- [x] Enter in a search dropdown can no longer send the whole form.
- [x] A notice from one order stayed on screen after opening another.
- [x] The User role's "Low stock" page asked for warehouses that role may not read.

**Finished when:** a clean machine goes from checkout to a paid sandbox order by following the README, and
the smoke script and the role list pass.

### Small backend items

Done in phase 5: `GET /shipments/awaiting` is paged and searchable (it stopped at the 200 oldest orders), and a
resolved webhook event shows who closed it, when, and the note.

| Item | Needed by |
| --- | --- |
| Optional: return the amount left to credit per invoice line. | 2c works without it |
| Optional: return the showroom name in the invoice list. The portal now asks for each showroom separately. | 2a works without it |
| Optional: list a user's past exports. | 3b works without it |

## 8. Decisions

| # | Question | Recommendation | Decide before |
| --- | --- | --- | --- |
| 1 | What happens when a paid order is cancelled? | **Decided 2026-12-22: refused** (409 `order_paid`) until credit notes cover its whole invoice | Decided |
| 2 | Should a page refresh keep the user signed in? | Keep today's behaviour for release. Changing it safely means moving the refresh token to an HttpOnly cookie in the backend | Phase 5 |
| 3 | Is the portal English only, or also Arabic? | **Decided 2026-12-22: English only.** No translation or right-to-left work in any phase | Decided |
| 4 | Are reports or a WhatsApp message log needed? | Not for this release: neither has an endpoint. The mock reports are removed | A later release |

## 9. Old sprints to phases

| Old sprint | Now |
| --- | --- |
| 0 to 6 | Done (fixes in phase 1) |
| 7 Invoicing | Phase 2 |
| 8 Payments and exports | Phase 3 |
| 9 Dashboard and cleanup | Phase 4 |
| 10 Hardening and release | Phase 5 |
