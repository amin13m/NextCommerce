# Phase 4 Delivery Report — Fulfillment, Warehouse Operations & Product Variants

Status: **Complete** (migration applied, tests/build passing)
Date: 2026-12-04
Repo: `D:\Projects\next-commerce-ts` (changes uncommitted, per instruction)
Migration: `src/db/migrations/0009_phase4_operations.sql`

Phase 1 RBAC, Phase 2 settings and Phase 3 notifications/tasks remain in force and green.

---

## 1. Scope delivered

- Explicit, validated fulfillment state machine from order approval to delivery outcome.
- Warehouse operations: receiving, confirmation, stock counting, discrepancy reporting, manual adjustments, full movement ledger.
- Product variant administration (create/edit/SKU/price/color/size/image/stock/activation) that keeps storefront, cart, checkout, reservation and cancellation behavior intact.
- Courier workspace with assigned-only shipments, pickup confirmation, delivery list, status updates, failure reason, notes and proof of delivery.
- Multi-warehouse readiness: warehouse-aware allocation, assignment-time relocation of reserved units, warehouse-aware cancellation restoration.
- Transactional stock integrity: no overselling, no duplicate deduction, idempotent receipt/transition/delivery operations, safe restoration, optimistic concurrency guard.
- Phase 1 RBAC enforced in server actions and pages for every new operational surface.
- Responsive Persian RTL operational UI (mobile-first lists, task queues, confirmations, status badges, error/feedback states).
- Phase 4 integration suite (`scripts/phase4-integration-test.ts`) plus production build and regression suites.

---

## 2. Database changes

Migration `0009_phase4_operations.sql` is applied to `sqlite.db` and recorded in the migration journal.

### New `warehouses`

`name`, `code` (unique, case-insensitive), `city`, `address`, `phone`, `is_active`, `is_default`, timestamps. Indexes on default and active flags. A default active warehouse is seeded (code `MAIN`) so existing stores keep working without manual setup.

### New `warehouse_stock`

Per-warehouse, per-product and optional per-variant stock.

- Partial unique index `(warehouse_id, product_id) WHERE variant_id IS NULL`
- Partial unique index `(warehouse_id, product_id, variant_id) WHERE variant_id IS NOT NULL`
- Indexes on product and variant.

### New `inventory_movements`

Append-only stock ledger: `warehouse_id`, `product_id`, `variant_id`, `before_stock`, `after_stock`, `delta`, `reason`, `source_type`, `source_id`, `actor_id`, `metadata`, `created_at`.

- Source types: `order`, `cancellation`, `adjustment`, `receiving`, `count`, `transfer`.
- Indexed by product, variant, warehouse, `(source_type, source_id)` and creation time.
- Every stock mutation writes a movement, including assignment-time warehouse relocation.

### New `inventory_receipts`

Receiving document with `warehouse_id`, `product_id`, `variant_id`, `quantity`, `status` (`pending` / `confirmed` / `cancelled`), `reference`, `note`, creator/confirmer and timestamps. Pending receipts never mutate stock.

### New `inventory_counts` + `inventory_count_items`

Count session per warehouse with item-level `system_stock`, `counted_stock` and `discrepancy_reason`. A counted difference cannot be confirmed without a reason. Confirmation reconciles aggregate and warehouse stock through the ledger.

### New `fulfillments`

One row per order (`order_id` unique) with:

- `status`, `warehouse_id`, `assigned_user_id`, `courier_id`
- `courier_name`, `courier_phone`, `tracking_code`
- `failure_reason`, `exception_note`, `proof_of_delivery`, `notes`
- `version` for optimistic concurrency
- timestamps for each operational stage (`assigned_at`, `picking_started_at`, `picked_at`, `packed_at`, `ready_at`, `courier_assigned_at`, `picked_up_at`, `delivered_at`, `failed_at`, `canceled_at`)
- creator/created/updated audit columns.

### New `fulfillment_history`

Append-only stage log: `event_type`, `from_status`, `to_status`, `actor_id`, `note`, `metadata`, `created_at`; indexed by fulfillment and timestamp.

### Permissions seeded (Phase 1 RBAC)

`fulfillment.view`, `fulfillment.manage`, `fulfillment.assign`, `courier.view`, `courier.update`, `warehouses.view`, `warehouses.manage`, `inventory.count`, `inventory.discrepancy`.

They are granted to the default roles through the RBAC seed without changing existing custom role assignments.

---

## 3. Fulfillment workflow

`src/app/feature/fulfillment/` implements the operational state machine:

```
pending_review
  → assigned               (warehouse + picker assignment)
  → picking
  → picked                 (picking confirmation)
  → packing
  → packed                 (packing completion)
  → ready_for_dispatch
  → courier_assigned       (courier / tracking code)
  → picked_up              (courier pickup confirmation)
  → out_for_delivery
  → delivered | failed_delivery | exception
        ↳ canceled (order cancellation, any non-terminal state)
```

Enforced rules:

- Transitions are validated against an explicit allowed-transition table; skipping stages is rejected.
- Same-status repeat requests are rejected as duplicates ("این مرحله قبلاً ثبت شده است.").
- Optimistic `status`/`version` guard returns a concurrency error instead of double-applying ("وضعیت هم‌زمان تغییر کرده است").
- Every transition writes `fulfillment_history` and `admin_logs` with actor, from/to status and note.
- Order status is synchronized in the same transaction: `picked_up` / `out_for_delivery` → `shipped`, `delivered` → `delivered`.
- Cancellation closes the fulfillment record as `canceled` for both admin and customer cancellation paths.
- Fulfillment is created lazily and idempotently for approved/processing orders (`ensureFulfillmentForOrderTx`), with a unique order constraint preventing duplicates.
- A failed delivery requires `failureReason`; it does not auto-restore stock, leaving the order in an explicit operational state.

---

## 4. Inventory operations

All mutations flow through `src/app/feature/inventory/stock-ledger.ts`; no code path updates product/variant/warehouse stock directly.

- **Receiving**: create pending receipt → confirm. Confirmation is atomic and idempotent; duplicate confirmation is rejected without changing stock. Aggregate and target warehouse stock increase together.
- **Counting**: count items store system vs counted stock. Confirmation requires a reason per discrepancy, applies the delta through the ledger and reports the discrepancy.
- **Adjustments**: warehouse + product/variant selector, increment/decrement with reason, cannot drive stock below zero, attributed to the acting employee.
- **History**: per-product movement history with source type, warehouse, actor and timestamps.
- **Low-stock alerts**: Phase 3 task creation (`inventory:low:<productId>`) fires once per product and is deduplicated.
- **Legacy adjustment path**: `adjustStockRepository` now delegates to the warehouse-aware implementation so older UI/actions cannot bypass the ledger.
- **Transfers**: assignment of a fulfillment to another warehouse moves already-reserved units between warehouses as `transfer` movements; aggregate stock is unchanged.

---

## 5. Product variants

`src/app/feature/product/variants-*` plus `VariantsManager` and `/admin/products/[id]/variants` provide:

- Create and edit SKU (unique), price, color, size, image and stock.
- Activate / deactivate; inactive variants are rejected at checkout.
- Opening stock is inserted at zero and applied through the stock ledger, so aggregate and default-warehouse rows stay consistent.
- Variant stock is reserved/deducted independently from base product stock; variant reservations and cancellation restoration are warehouse-aware.
- Storefront, cart, checkout, order and fulfillment paths continue to use the existing variant contract.

---

## 6. Multi-warehouse allocation

- Every product/variant has an aggregate stock plus per-warehouse allocations.
- The default warehouse is created lazily and used for legacy flows.
- Fulfillment assignment chooses a warehouse and relocates the already-reserved quantity from the order's current warehouse to the target warehouse. If the source allocation is insufficient, assignment fails with `WAREHOUSE_ALLOCATION_INSUFFICIENT`.
- Assignment to a missing or inactive warehouse is rejected.
- Cancellation restores stock into the warehouse recorded on the fulfillment (not blindly into the default warehouse).
- Invariant preserved: aggregate stock equals the sum of warehouse allocations after order, transfer and cancellation flows.

---

## 7. Security & RBAC

Permissions are checked with `requirePermission(...)` in server actions and `requirePermission` / `requireAdmin` in pages. UI hiding is never the only barrier.

Default role matrix (relevant Phase 4 rows):

| Capability | super_admin | admin_manager | inventory_manager | warehouse_staff | fulfillment_staff | courier | finance_manager |
| --- | --- | --- | --- | --- | --- | --- | --- |
| View fulfillment | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| Manage fulfillment stages | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| Assign warehouse/picker/courier | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| View courier shipments | ✓ | ✓ | — | — | ✓ | ✓ | — |
| Update delivery status | ✓ | ✓ | — | — | ✓ | ✓ | — |
| View warehouses | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| Manage warehouses | ✓ | ✓ | ✓ | — | — | — | — |
| Receive stock | ✓ | ✓ | ✓ | ✓ | — | — | — |
| Adjust stock | ✓ | ✓ | ✓ | ✓ | — | — | — |
| Count / report discrepancy | ✓ | ✓ | ✓ | ✓ | — | — | — |
| Refund payment | ✓ | ✓ | — | — | — | — | ✓ |
| Edit products / prices | ✓ | ✓ | ✓ | — | — | — | — |
| Change store settings | ✓ | ✓ | — | — | — | — | — |

Explicit guarantees verified by tests:

- Warehouse staff can operate stock but **cannot refund**.
- Courier can update delivery but **cannot change products/prices**, refund or adjust stock.
- Fulfillment staff **cannot edit payment configuration or refund**.
- Finance manager can refund but **cannot arbitrarily change stock**.
- Super admin retains implicit full access.

Courier access is additionally scoped in SQL: `getCourierShipmentDetailRepository` returns `null` unless `fulfillments.courierId === courierId`, and the courier list strips customer phone and monetary totals. Unassigned couriers cannot view or transition a shipment even if they guess the ID.

---

## 8. Operational UI (Persian RTL, mobile-first)

New pages:

- `/admin/fulfillment` — queue with quick status filters, search, pagination, status/time badges.
- `/admin/fulfillment/[id]` — assignment (warehouse, picker, courier, tracking), stage controls, history, notes.
- `/admin/courier` — assigned-only delivery list with minimal customer data.
- `/admin/courier/[id]` — pickup / out-for-delivery / delivered / failed controls, failure reason, notes, proof of delivery.
- `/admin/inventory/warehouses` + `/admin/inventory/warehouses/[id]` — warehouse CRUD, stock overview, active/default states.
- `/admin/inventory/receipts` — create/confirm receiving documents.
- `/admin/inventory/counts` — count sessions and discrepancy reasons.
- `/admin/inventory/discrepancies` — confirmed discrepancy report.
- `/admin/inventory/history` — ledger history with actor and source.
- `/admin/products/[id]/variants` — variant manager linked from the product edit page.

Sidebar navigation, order-detail fulfillment links, empty states, confirmation feedback, error messages and status labels follow the existing design tokens and `formatJalaliDateTime` / `formatNumber` / `formatPrice` helpers.

---

## 9. Integrity guarantees

- **No untracked stock mutation**: all writes go through `applyStockChangeTx` / `applyWarehouseDeltaTx` and always insert `inventory_movements`.
- **No overselling**: stock checks and updates run in one transaction with a compare-and-set guard (`INVENTORY_CONFLICT` on stale state).
- **No duplicate deduction**: checkout deducts once per order; delivery and fulfillment transitions never deduct stock again.
- **Idempotency**: receipt confirmation, fulfillment transitions and delivery confirmation reject repeats.
- **Safe cancellation**: cancellation restores reserved stock into the fulfillment warehouse exactly once; double cancellation is rejected.
- **Variant correctness**: variant reservations use variant stock, never silently fall back to product stock.
- **Aggregate ↔ warehouse consistency**: verified after receipt, count, adjustment, transfer, order and cancellation scenarios.
- **Audit trail**: `admin_logs`, `fulfillment_history` and `inventory_movements` retain actor, before/after values, source and timestamps.
- **Payment/order consistency**: fulfillment changes and order status changes happen in the same transaction.

---

## 10. Verification

Commands run from `D:\Projects\next-commerce-ts`:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| `npm run test:phase4` | **76/76 checks pass** |
| `npm run test:rbac` | 29/29 pass |
| `npm run test:settings` | 36/36 pass |
| `npm run test:phase3` | 185/185 pass |
| `npm run build` | Pass (all new routes compiled) |
| `npm run lint` | Phase 4 files clean; repo-wide lint still reports 8 pre-existing errors in untouched storefront components (`MobileProductFilters`, `ProductFilterSidebar` ×3, `ProductSearch`, `ProductsPage`, `db/seed.ts` ×2) and existing warnings |

`scripts/phase4-integration-test.ts` copies `sqlite.db` to a temporary database, dynamically imports modules after setting `DB_PATH`, exercises the real service/repository layer, prints per-check PASS/FAIL, closes the SQLite client and removes the temp file.

Coverage includes:

- Phase 4 tables and permission seeds.
- Default/secondary/inactive warehouse creation, case-insensitive code uniqueness, single default.
- Receipt creation, pending-no-op, confirmation, duplicate confirmation.
- Count discrepancy reason requirement, reconciliation, discrepancy report.
- Manual adjustment, negative-stock rejection, employee-attributed history.
- Low-stock task generation/deduplication.
- Variant create/edit/activate/deactivate, ledger-backed opening stock, inactive checkout rejection, unique SKU.
- Full order → assignment → picking → picked → packing → packed → ready → courier → pickup → out for delivery → delivered flow.
- Duplicate transition and duplicate delivery rejection.
- Failed delivery reason requirement, failed state persistence, illegal jump to delivered.
- Cancellation restoration into the assigned warehouse, fulfillment closure, double-cancel rejection, aggregate/warehouse equality.
- Variant reservation/restoration and variant oversell prevention.
- Stale concurrent stock update rejection with no movement written.
- Audit log and fulfillment history retention, transfer movements.

---

## 11. Known limitations / notes

- **Single-database SQLite**: concurrency protection is optimistic (compare-and-set), not row-level locking. It is correct for this deployment but high-contention bursts may surface `INVENTORY_CONFLICT` retries.
- **Warehouse selection is manual**: allocation does not yet auto-split a single order across warehouses or auto-pick the nearest warehouse; a fulfillment is assigned to one warehouse at a time and units are relocated there.
- **Failed delivery is terminal in the UI**: there is no automatic reattempt/return-to-warehouse workflow. Operators can move to `exception`/`canceled` through existing paths; automatic restocking on return is not implemented.
- **Courier assignment uses staff users**: couriers are users with the `courier` role; external courier companies are represented by free-text name/phone, not separate entities.
- **Proof of delivery is textual** (code/note); file upload for POD is not part of this phase.
- **Lint baseline**: the repo-wide lint command exits non-zero because of pre-existing errors in storefront components and `db/seed.ts`, which are outside the Phase 4 change surface. Phase 4 files pass ESLint cleanly.
- **No commits/pushes** were made; all Phase 2–4 work remains uncommitted as instructed.
- Leftover untracked helper files from earlier phases (`tmp-cod-collection-test.ts`, `tmp-runtime-test.ts`) were left untouched.

---

## 12. Primary file map

Backend:

- `src/app/feature/fulfillment/{types,schema,repository,service}.ts`, `actions/manage.ts`
- `src/app/feature/inventory/{stock-ledger,operations-types,operations-schema,operations-repository,operations-service}.ts`, `actions/{receive-stock,count-stock,warehouses,adjust-stock}.ts`
- `src/app/feature/product/{variants-schema,variants-repository,variants-service}.ts`, `actions/variants.ts`
- `src/app/feature/order/{customer-repository,repository,stock}.ts` (fulfillment sync + warehouse-aware restoration)
- `src/db/schema.ts`, `src/db/migrations/0009_phase4_operations.sql`, `src/db/rbac-seed.ts`

UI:

- `src/app/admin/fulfillment/**`, `src/app/admin/courier/**`
- `src/app/admin/inventory/{warehouses,receipts,counts,discrepancies,history}/**`
- `src/app/admin/products/[id]/variants/page.tsx`
- `src/app/feature/fulfillment/components/{FulfillmentControls,CourierControls}.tsx`
- `src/app/feature/inventory/components/{WarehouseForm,ReceiptForm,StockOperationForms}.tsx`
- `src/app/feature/product/components/VariantsManager.tsx`

Tests:

- `scripts/phase4-integration-test.ts` (`npm run test:phase4`)
