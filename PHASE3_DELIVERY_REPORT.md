# Phase 3 Delivery Report — Notifications, Tasks & Role-Based Operations

Status: **Complete** (migration applied, tests/build passing)
Date: 2026-12-04
Repo: `D:\Projects\next-commerce-ts` (changes uncommitted, per instruction)

---

## 1. Scope delivered

- Unified, RBAC-aware notification center.
- Separate task-management workflow with assignment history and validated lifecycle.
- Automatic task/notification generation from existing order, payment, inventory and shipping flows.
- Permission-driven `/admin` operations dashboard for every default and custom role.
- Real-time refresh through the existing shell (polling + focus/visibility), no new infrastructure.
- Ownership and assignment security enforced in SQL/service layers, not only in the UI.
- Integration test suite and production build verification.

Phase 2 settings architecture and limitations remain in force.

---

## 2. Database changes

Migration: `src/db/migrations/0008_purple_redwing.sql` (applied to `sqlite.db`).

### Extended `notifications`

Added:

| Column | Purpose |
| --- | --- |
| `role_id` | Role/eligible-group broadcast target |
| `type` | Machine event type (`order.created`, `payment.failed`, …) |
| `priority` | `low` / `normal` / `high` / `urgent` |
| `entity_type`, `entity_id` | Related order/product/payment/task |
| `href` | Direct destination URL |
| `dedupe_key` | Unique event key to prevent duplicates |
| `expires_at` | Optional expiry; expired rows are hidden |
| `archived_at` | Optional archive flag; archived rows are hidden |
| `is_read` | Retained legacy flag for compatibility/backfill |

Indexes: `user`, `role`, `is_read`, `created_at`, unique `dedupe_key`.
Existing notifications were backfilled into the rebuilt table without data loss.

### New `notification_reads`

Per-user read state for direct and role-addressed notifications.

- Unique `(notification_id, user_id)`, index on `user_id`.
- Cascades on notification/user deletion.
- Legacy `is_read = 1` rows were backfilled into this table.

### New `tasks`

- `type`, `title`, `description`
- `status` (`pending`, `in_progress`, `waiting`, `completed`, `cancelled`)
- `priority`, optional `due_date`, `notes`
- `assigned_user_id`, `assigned_role_id`
- `related_type`, `related_id` (order/product/payment)
- `dedupe_key`, `created_by`, completion/cancellation audit columns
- Indexes on status, priority, assignee, role, due date and related entity
- **Partial unique index on `dedupe_key` for open tasks only**, so completed/cancelled history does not block a later recurrence.

### New `task_history`

Append-only log: creation, status changes, reassignment, notes, completion/cancellation.

- Records `from_status`/`to_status`, `from_user`/`to_user`, `from_role`/`to_role`, actor, note, metadata, timestamp.
- Cascades with the task.
- New permissions seeded and granted without touching existing role assignments:

| Role | `notifications.view` | `tasks.view` | `tasks.manage` | `tasks.assign` |
| --- | --- | --- | --- | --- |
| `admin_manager` | ✓ | ✓ | ✓ | ✓ |
| `fulfillment_staff` | ✓ | ✓ | ✓ | ✓ |
| `inventory_manager` | ✓ | ✓ | ✓ | — |
| `warehouse_staff` | ✓ | ✓ | ✓ | — |
| `courier` | ✓ | ✓ | ✓ | — |
| `finance_manager` | ✓ | ✓ | ✓ | — |
| `customer_support` | ✓ | ✓ | ✓ | — |
| `catalog_manager`, `content_manager`, `marketing_manager`, `analyst` | ✓ | ✓ | — | — |
| `super_admin` | implicit | implicit | implicit | implicit |

New permission keys: `notifications.view`, `tasks.view`, `tasks.manage`, `tasks.assign`.
Module labels and default-role definitions updated in `src/app/feature/rbac/defaults.ts`.

---

## 3. Automatic events → tasks and notifications

All handlers are transaction-aware and receive the caller’s `tx`, so a business
mutation and its tasks/notifications commit or roll back together.

| Business event | Hook site | Task created | Assigned role | Notification |
| --- | --- | --- | --- | --- |
| New order placed | `order/customer-repository.ts` | `order_review` | `admin_manager` | `order.created` |
| Order confirmed (admin or successful payment) | `order/service.ts`, `payment/repository.ts` | `order_fulfillment`, `courier_assignment` | `fulfillment_staff` | `order.paid` / `order.processing` |
| Order shipped | `order/service.ts` | `courier_delivery` | `courier` | `order.shipped` |
| COD order shipped | `order/service.ts` | `cod_collection` | `finance_manager` | `order.shipped` |
| Order delivered | `order/service.ts` | completes delivery task | — | — |
| Order cancelled | `order/repository.ts`, `customer-repository.ts`, `payment/repository.ts` | closes open order tasks; customer cancellation adds `support_case`; paid cancellation adds `refund_review` | `customer_support` / `finance_manager` | `order.cancelled` |
| Payment failed | `payment/repository.ts` | `payment_failure` | `finance_manager` | `payment.failed` |
| Refund recorded | `payment/repository.ts` | `refund_review` | `finance_manager` | `payment.refunded` |
| COD collected | `payment/repository.ts` | completes `cod_collection` | — | `payment.cod_collected` |
| Inventory adjusted above threshold | `inventory/repository.ts` | `inventory_receive` (increment mode) | `warehouse_staff` | `inventory.received` |
| Inventory at/below threshold | `inventory/repository.ts`, order creation | `inventory_low_stock` | `inventory_manager` | `inventory.low_stock` |
| Task reassigned | `tasks/repository.ts` | assignment history recorded | new user/role | `task.assigned` to the new assignee |

Idempotency rules:

- One-shot business tasks check for any existing task with the same `dedupe_key` before insertion, so retries do not recreate them after completion.
- Low-stock and receiving tasks opt into recurrence, because a new stock cycle is a new operational unit; the partial unique index still prevents duplicates while one is open.
- Notifications use `INSERT … ON CONFLICT DO NOTHING` on the unique `dedupe_key`.
- Repeated confirmation/shipping/payment callbacks are covered by the integration suite.

---

## 4. Task lifecycle and security

- Statuses exactly: `pending`, `in_progress`, `waiting`, `completed`, `cancelled` (Persian labels: در انتظار، در حال انجام، در انتظار پاسخ، تکمیل شده، لغو شده).
- Explicit transition graph:
  - open statuses can move to each other, `completed` or `cancelled`;
  - `completed` and `cancelled` are terminal.
  - Reopening is rejected; follow-up work must be a new task.
- Status update is guarded by the expected current status (optimistic `WHERE status = fromStatus`) and writes a `task_history` row.
- Visibility: assigned user, members of the assigned role, or actors holding `tasks.assign` / super admin.
- `tasks.manage` is required to change status or add notes; `tasks.assign` is required to reassign.
- Reassignment records actor, previous/new user and role, and optional note; it notifies only the new assignee.
- Task detail/list/count queries apply visibility in SQL; the UI is not the security boundary.
- Page access is gated by `notifications.view` / `tasks.view` / `tasks.manage` / `tasks.assign` via `requirePermission`.

---

## 5. Notification behavior

- Targets either a user, a role, or both (role rows are fanned out per user via `notification_reads`).
- Visibility SQL: `(user_id = actor OR role_id IN actor.activeRoles)`, excluding archived and expired rows.
- Per-user read state means one role broadcast can be read by one member without affecting others.
- Mark-one-read validates visibility first; forged IDs cannot create read rows.
- Mark-all-read only affects visible notifications.
- Dedupe prevents duplicate notification rows for the same event.
- Routes: `/admin/notifications`; header dropdown shows recent unread items and a direct link.

### Task UI

- `/admin/tasks`: search/status/priority/type filters, open counts, overdue indicators, assignment info, priority badges, direct links.
- `/admin/tasks/[id]`: description, related entity, assignee/role, due date, notes, full history, status transition form, note form, reassignment form (permission-gated).
- `/admin/notifications`: read/unread/type/priority filters, priority indicators, role labels, mark-read and mark-all-read, direct navigation.
- Notification count and task count are fetched and displayed separately in the header and sidebar.

---

## 6. Role-based dashboard behavior

`getOperationsDashboard(user)` builds the page from permissions, never from hardcoded role names.

| Area | Visibility rule | Content |
| --- | --- | --- |
| Sales/revenue | `reports.view` or super admin | Revenue metric, order analytics |
| Orders | `orders.view` | Pending/paid/processing metrics, recent orders, order pipeline |
| Inventory | `inventory.view` | Low-stock/out-of-stock metrics, low-stock queue |
| Payments | `payments.view` | Failed/pending/COD/refund metrics and payment queue |
| Customers | `customers.view` | Recent customers queue |
| Staff activity | `audit.view` | Recent admin log entries |
| Tasks | `tasks.view` | “My tasks”, open-task metric and task groups |
| Task group: review | `orders.view` / `orders.approve` / `orders.process` | `order_review` |
| Task group: fulfillment | order/shipping permissions | `order_fulfillment`, `courier_assignment` |
| Task group: courier | shipping permissions | `courier_delivery` |
| Task group: inventory | inventory permissions | `inventory_low_stock`, `inventory_receive` |
| Task group: finance | payment permissions | `payment_failure`, `refund_review`, `cod_collection` |
| Task group: support | customer/message permissions | `support_case` |

Default-role outcomes (verified):

- **Super Admin**: all metrics, all task groups, staff activity, sales.
- **Admin (`admin_manager`)**: pending orders, products needing attention, customer/operational queues, all task groups (except role-management-only surfaces), sales.
- **Warehouse**: receiving/low-stock/inventory work; no finance or sales analytics.
- **Fulfillment**: picking/packing/courier-assignment work; no finance.
- **Courier**: delivery tasks only; no inventory or finance.
- **Finance**: payment/refund/COD queues; no inventory or courier tasks.
- **Support**: support cases and customer queues; no finance/inventory/courier groups.
- **Custom roles**: sections are derived from the permissions actually granted (tested with custom inventory-only and shipping-only roles).

---

## 7. Real-time updates

- Existing admin shell now refreshes server data every **30 seconds**.
- Additional refresh on window focus and tab visibility change.
- Shell receives unread notification count, recent notifications, open task count and operational counters in one server pass.
- No WebSocket/queue/background worker was introduced.

---

## 8. Verification

Commands run from the repository root:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass |
| Scoped `eslint` (notifications, tasks, dashboard, admin shell/pages, event hooks, relations, test script) | Pass, 0 errors / 0 warnings |
| `npm run test:phase3` | **185/185 checks passed** |
| `npm run test:rbac` | **29/29 checks passed** |
| `npm run test:settings` | **36/36 checks passed** |
| `npm run build` | Pass; `/admin`, `/admin/notifications`, `/admin/tasks`, `/admin/tasks/[id]` compiled |

Phase 3 suite (`scripts/phase3-integration-test.ts`, `npm run test:phase3`) copies the real DB to an isolated temp file and covers:

- schema/permission presence;
- every default role’s dashboard visibility and sales gating;
- custom inventory-only and shipping-only roles;
- notification ownership, role broadcast visibility, per-user read state, forged mark-read rejection;
- duplicate notification suppression;
- task creation, open-task dedupe, transition graph, terminal-state enforcement, history;
- task visibility isolation, unauthorized status change, unauthorized reassignment, authorized reassignment + new-assignee notification + history;
- notes;
- automatic tasks from order creation/confirmation/shipping/delivery/cancellation, COD collection, payment failure, refund, low stock and incoming stock;
- idempotency of repeated events;
- separation of notification and task counters.

Browser spot-checks (super admin, dev server on `localhost:3000`):

- `/admin`: operations dashboard, all groups, metrics and sales visible; no console errors.
- `/admin/notifications`: filters and notification list; unread/total counters correct; no console errors.
- `/admin/tasks`: filters, empty state, open-task counter; no console errors.
- `/admin/tasks/[id]`: temporary task rendered with history and all action forms; status transition submitted successfully and wrote history; task then removed and counters returned to zero.
- `/admin/tasks/999999`: clean 404, no crash.
- Header/sidebar badges show notification and task counts independently.

Pre-existing lint errors in unrelated catalogue/product files remain untouched and were not introduced by Phase 3.

---

## 9. Decisions and limitations

1. **No support-ticket table exists**, so a customer-initiated cancellation is the canonical support event for `support_case`. A dedicated ticket module can emit the same task type later.
2. **No email/SMS/push delivery**: notifications are in-app only; the existing delivery constraint from Phase 2 still applies.
3. **Polling, not push**: 30-second refresh plus focus/visibility keeps the existing architecture and adds no infrastructure.
4. **Role dashboards are permission-derived**; custom roles automatically receive the sections their permissions imply.
5. **Task notifications on reassignment** target the new assignee only; prior assignees retain task history but not the task.
6. **Expiration/archive** fields are enforced by visibility queries; this phase exposes no archive UI.
7. **Terminal tasks are immutable**; follow-up work is a new task, preserving audit history.
8. **Order status graph and payment/inventory integrity are unchanged**; tasks observe existing transitions rather than adding new ones.
9. Phase 2 limitations remain: shipping fee calculation, payment fees/regions, logo upload (URL-only), and the `mock`-only online provider.

---

## 10. Key files

- `src/app/feature/notifications/{types,schema,repository,service}.ts`
- `src/app/feature/notifications/actions/update.ts`
- `src/app/feature/tasks/{types,schema,repository,service,events}.ts`
- `src/app/feature/tasks/actions/update.ts`
- `src/app/feature/tasks/components/TaskControls.tsx`
- `src/app/feature/dashboard/{service,types,repository}.ts`
- `src/components/admin/{AdminShell,AdminHeader,AdminSidebar,OperationsDashboard}.tsx`
- `src/app/admin/{page,layout}.tsx`
- `src/app/admin/notifications/page.tsx`
- `src/app/admin/tasks/page.tsx`, `src/app/admin/tasks/[id]/page.tsx`
- `src/app/feature/order/{customer-repository,repository,service}.ts`
- `src/app/feature/payment/repository.ts`
- `src/app/feature/inventory/repository.ts`
- `src/app/feature/rbac/defaults.ts`
- `src/db/{schema,relations}.ts`
- `src/db/migrations/0008_purple_redwing.sql`
- `scripts/phase3-integration-test.ts`
