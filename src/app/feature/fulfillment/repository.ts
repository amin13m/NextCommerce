import {
  and,
  asc,
  desc,
  eq,
  inArray,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { db } from "@/db"
import {
  addresses,
  adminLogs,
  fulfillmentHistory,
  fulfillments,
  orderItems,
  orderStatusHistory,
  orders,
  productVariants,
  products,
  roles,
  staffProfiles,
  userRoles,
  users,
  warehouseStock,
  warehouses,
} from "@/db/schema"

import {
  applyWarehouseDeltaTx,
  ensureWarehouseStockTx,
  getDefaultWarehouseIdTx,
  insertInventoryMovementTx,
} from "@/app/feature/inventory/stock-ledger"
import {
  ensureCourierAssignmentTaskTx,
  ensureOrderFulfillmentTaskTx,
  ensureOrderFulfillmentTasksTx,
  onFulfillmentAssignedTx,
  onFulfillmentExceptionTx,
  onFulfillmentFailedTx,
  onOrderDeliveredTx,
  onOrderShippedTx,
} from "@/app/feature/tasks/events"
import { notifyOrderCustomerTx } from "@/app/feature/notifications/order-events"

import {
  canCourierTransition,
  canTransitionFulfillment,
  FULFILLMENT_TRANSITIONS,
  type FulfillmentDetail,
  type FulfillmentListQuery,
  type FulfillmentStatus,
  type FulfillmentTransitionInput,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const OPEN_STATUSES: FulfillmentStatus[] = [
  "pending_review",
  "assigned",
  "picking",
  "picked",
  "packing",
  "packed",
  "ready_for_dispatch",
  "courier_assigned",
  "picked_up",
  "out_for_delivery",
  "failed_delivery",
  "exception",
]

const customerUser = alias(users, "fulfillment_customer")
const assignedUser = alias(users, "fulfillment_assigned_user")
const courierUser = alias(users, "fulfillment_courier")
const historyActor = alias(users, "fulfillment_history_actor")

function toStatus(value: string | null): FulfillmentStatus {
  return (value ?? "pending_review") as FulfillmentStatus
}

function variantLabel(color: string | null, size: string | null) {
  return [color, size].filter(Boolean).join(" / ") || null
}

function itemCountExpression() {
  return sql<number>`(
    SELECT COALESCE(SUM(oi.quantity), 0)
    FROM order_items oi
    WHERE oi.order_id = ${orders.id}
  )`
}

/* ==========================================================================
   ENSURE / SYNC
   ========================================================================== */

export function ensureFulfillmentForOrderTx(
  tx: DbTx,
  orderId: number,
  actorId: number | null
) {
  const order = tx
    .select({
      id: orders.id,
      status: orders.status,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .get()

  if (!order) return null

  const existing = tx
    .select({ id: fulfillments.id, status: fulfillments.status })
    .from(fulfillments)
    .where(eq(fulfillments.orderId, orderId))
    .get()

  if (existing) {
    return { id: existing.id, status: toStatus(existing.status) }
  }

  const status: FulfillmentStatus =
    order.status === "shipped"
      ? "out_for_delivery"
      : order.status === "delivered"
        ? "delivered"
        : order.status === "canceled"
          ? "canceled"
          : "pending_review"

  const now = new Date()
  const warehouseId = getDefaultWarehouseIdTx(tx)

  const inserted = tx
    .insert(fulfillments)
    .values({
      orderId,
      warehouseId,
      status,
      createdBy: actorId,
      deliveredAt: status === "delivered" ? now : null,
      canceledAt: status === "canceled" ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: fulfillments.id })
    .get()

  tx.insert(fulfillmentHistory)
    .values({
      fulfillmentId: inserted.id,
      eventType: "created",
      toStatus: status,
      actorId,
      note: "رکورد آماده‌سازی سفارش ایجاد شد.",
      createdAt: now,
    })
    .run()

  /*
   * Creating the operational record is the moment the warehouse queue starts.
   * Keep the task queue in sync so a fulfillment record can never exist without
   * its preparation task (the task dedupe key makes this idempotent).
   */
  if (status === "pending_review") {
    ensureOrderFulfillmentTasksTx(tx, { orderId })
  }

  return { id: inserted.id, status }
}

export async function ensureFulfillmentForOrder(
  orderId: number,
  actorId: number | null
) {
  return db.transaction((tx) =>
    ensureFulfillmentForOrderTx(tx, orderId, actorId)
  )
}

/**
 * Mirrors an order status change into the operational fulfillment record. The
 * order status remains authoritative for storefront/payment; this keeps the
 * warehouse and courier queues consistent when an admin advances an order
 * directly.
 */
export function syncFulfillmentForOrderStatusTx(
  tx: DbTx,
  orderId: number,
  orderStatus: string,
  actorId: number | null
) {
  const current = tx
    .select({
      id: fulfillments.id,
      status: fulfillments.status,
      courierId: fulfillments.courierId,
    })
    .from(fulfillments)
    .where(eq(fulfillments.orderId, orderId))
    .get()

  if (!current) {
    if (orderStatus === "paid" || orderStatus === "processing") {
      ensureFulfillmentForOrderTx(tx, orderId, actorId)
    }
    return
  }

  const from = toStatus(current.status)

  /*
   * Advancing an existing record into the operational phase must also repair a
   * missing task row (legacy records created before task synchronisation). The
   * event helpers deduplicate on the stable order key, so this is a no-op when
   * the task already exists and never reopens a closed one.
   */
  if (orderStatus === "paid" || orderStatus === "processing") {
    const taskableStatuses: FulfillmentStatus[] = [
      "pending_review",
      "assigned",
      "picking",
      "picked",
      "packing",
      "packed",
      "ready_for_dispatch",
      "courier_assigned",
    ]

    if (taskableStatuses.includes(from)) {
      ensureOrderFulfillmentTaskTx(tx, { orderId })

      if (
        from !== "courier_assigned" &&
        !current.courierId
      ) {
        ensureCourierAssignmentTaskTx(tx, { orderId })
      }
    }
  }

  const target: FulfillmentStatus | null =
    orderStatus === "shipped" &&
    from !== "delivered" &&
    from !== "canceled" &&
    from !== "out_for_delivery" &&
    from !== "failed_delivery"
      ? "out_for_delivery"
      : orderStatus === "delivered" && from !== "delivered" && from !== "canceled"
        ? "delivered"
        : orderStatus === "canceled" && from !== "delivered" && from !== "canceled"
          ? "canceled"
          : null

  if (!target || target === from) return

  const now = new Date()

  tx.update(fulfillments)
    .set({
      status: target,
      version: sql`${fulfillments.version} + 1`,
      deliveredAt: target === "delivered" ? now : undefined,
      canceledAt: target === "canceled" ? now : undefined,
      updatedAt: now,
    })
    .where(eq(fulfillments.id, current.id))
    .run()

  tx.insert(fulfillmentHistory)
    .values({
      fulfillmentId: current.id,
      eventType: "order_status_sync",
      fromStatus: from,
      toStatus: target,
      actorId,
      note: `وضعیت آماده‌سازی با وضعیت سفارش (${orderStatus}) همگام شد.`,
      createdAt: now,
    })
    .run()
}

/**
 * Called inside the order cancellation transaction so operational records do
 * not remain open for a canceled order.
 */
export function syncFulfillmentCanceledForOrderTx(
  tx: DbTx,
  orderId: number,
  actorId: number | null,
  note: string
) {
  const current = tx
    .select({ id: fulfillments.id, status: fulfillments.status })
    .from(fulfillments)
    .where(eq(fulfillments.orderId, orderId))
    .get()

  if (!current || current.status === "canceled" || current.status === "delivered") {
    return
  }

  const now = new Date()

  tx.update(fulfillments)
    .set({ status: "canceled", canceledAt: now, updatedAt: now })
    .where(eq(fulfillments.id, current.id))
    .run()

  tx.insert(fulfillmentHistory)
    .values({
      fulfillmentId: current.id,
      eventType: "cancelled",
      fromStatus: current.status,
      toStatus: "canceled",
      actorId,
      note,
      createdAt: now,
    })
    .run()
}

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getFulfillmentListRepository(
  query: FulfillmentListQuery,
  options?: { courierId?: number }
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 50)

  const conditions: SQL[] = []

  if (options?.courierId) {
    conditions.push(eq(fulfillments.courierId, options.courierId))
  }

  if (query.status === "open") {
    conditions.push(inArray(fulfillments.status, OPEN_STATUSES))
  } else if (query.status && query.status !== "all") {
    conditions.push(eq(fulfillments.status, query.status))
  }

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(customerUser.name, term),
        like(customerUser.email, term),
        like(sql`CAST(${orders.id} AS TEXT)`, term),
        like(sql`CAST(${fulfillments.id} AS TEXT)`, term)
      ) as SQL
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select({
      id: fulfillments.id,
      orderId: fulfillments.orderId,
      status: fulfillments.status,
      warehouseName: warehouses.name,
      assignedUserName: assignedUser.name,
      courierName: sql<
        string | null
      >`COALESCE(${courierUser.name}, ${fulfillments.courierName})`,
      customerName: customerUser.name,
      city: orders.shippingCity,
      total: orders.total,
      itemCount: itemCountExpression(),
      failureReason: fulfillments.failureReason,
      createdAt: fulfillments.createdAt,
      updatedAt: fulfillments.updatedAt,
    })
    .from(fulfillments)
    .innerJoin(orders, eq(orders.id, fulfillments.orderId))
    .innerJoin(customerUser, eq(customerUser.id, orders.userId))
    .leftJoin(warehouses, eq(warehouses.id, fulfillments.warehouseId))
    .leftJoin(assignedUser, eq(assignedUser.id, fulfillments.assignedUserId))
    .leftJoin(courierUser, eq(courierUser.id, fulfillments.courierId))
    .where(where)
    .orderBy(desc(fulfillments.updatedAt), desc(fulfillments.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(fulfillments)
    .innerJoin(orders, eq(orders.id, fulfillments.orderId))
    .innerJoin(customerUser, eq(customerUser.id, orders.userId))
    .where(where)

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

/* ==========================================================================
   DETAIL
   ========================================================================== */

export async function getFulfillmentByIdRepository(
  id: number
): Promise<FulfillmentDetail | null> {
  const rows = await db
    .select({
      id: fulfillments.id,
      orderId: fulfillments.orderId,
      status: fulfillments.status,
      warehouseId: fulfillments.warehouseId,
      warehouseName: warehouses.name,
      assignedUserId: fulfillments.assignedUserId,
      assignedUserName: assignedUser.name,
      courierId: fulfillments.courierId,
      courierName: sql<
        string | null
      >`COALESCE(${courierUser.name}, ${fulfillments.courierName})`,
      courierPhone: sql<
        string | null
      >`COALESCE(${courierUser.phone}, ${fulfillments.courierPhone})`,
      trackingCode: fulfillments.trackingCode,
      failureReason: fulfillments.failureReason,
      exceptionNote: fulfillments.exceptionNote,
      proofOfDelivery: fulfillments.proofOfDelivery,
      notes: fulfillments.notes,
      customerName: customerUser.name,
      customerEmail: customerUser.email,
      customerPhone: customerUser.phone,
      shippingCity: orders.shippingCity,
      shippingStreet: orders.shippingStreet,
      shippingPostalCode: orders.shippingPostalCode,
      addressCity: addresses.city,
      addressStreet: addresses.street,
      addressPostalCode: addresses.postalCode,
      total: orders.total,
      paymentMethod: orders.paymentMethod,
      orderStatus: orders.status,
      createdAt: fulfillments.createdAt,
      updatedAt: fulfillments.updatedAt,
      deliveredAt: fulfillments.deliveredAt,
    })
    .from(fulfillments)
    .innerJoin(orders, eq(orders.id, fulfillments.orderId))
    .innerJoin(customerUser, eq(customerUser.id, orders.userId))
    .leftJoin(addresses, eq(addresses.id, orders.addressId))
    .leftJoin(warehouses, eq(warehouses.id, fulfillments.warehouseId))
    .leftJoin(assignedUser, eq(assignedUser.id, fulfillments.assignedUserId))
    .leftJoin(courierUser, eq(courierUser.id, fulfillments.courierId))
    .where(eq(fulfillments.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  const [items, history] = await Promise.all([
    db
      .select({
        id: orderItems.id,
        productId: orderItems.productId,
        productName: products.name,
        productSku: products.sku,
        variantId: orderItems.variantId,
        color: productVariants.color,
        size: productVariants.size,
        quantity: orderItems.quantity,
        unitPrice: orderItems.price,
      })
      .from(orderItems)
      .innerJoin(products, eq(products.id, orderItems.productId))
      .leftJoin(
        productVariants,
        eq(productVariants.id, orderItems.variantId)
      )
      .where(eq(orderItems.orderId, row.orderId))
      .orderBy(asc(orderItems.id)),

    db
      .select({
        id: fulfillmentHistory.id,
        eventType: fulfillmentHistory.eventType,
        fromStatus: fulfillmentHistory.fromStatus,
        toStatus: fulfillmentHistory.toStatus,
        actorName: historyActor.name,
        note: fulfillmentHistory.note,
        createdAt: fulfillmentHistory.createdAt,
      })
      .from(fulfillmentHistory)
      .leftJoin(historyActor, eq(historyActor.id, fulfillmentHistory.actorId))
      .where(eq(fulfillmentHistory.fulfillmentId, id))
      .orderBy(desc(fulfillmentHistory.createdAt), desc(fulfillmentHistory.id)),
  ])

  const status = toStatus(row.status)
  const mappedItems = items.map((item) => ({
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    productSku: item.productSku,
    variantId: item.variantId,
    variantLabel: variantLabel(item.color, item.size),
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.quantity * item.unitPrice,
  }))

  const city = row.shippingCity ?? row.addressCity ?? null
  const street = row.shippingStreet ?? row.addressStreet ?? null
  const postalCode =
    row.shippingPostalCode ?? row.addressPostalCode ?? null

  return {
    id: row.id,
    orderId: row.orderId,
    status,
    warehouseId: row.warehouseId,
    warehouseName: row.warehouseName,
    assignedUserId: row.assignedUserId,
    assignedUserName: row.assignedUserName,
    courierId: row.courierId,
    courierName: row.courierName,
    courierPhone: row.courierPhone,
    trackingCode: row.trackingCode,
    failureReason: row.failureReason,
    exceptionNote: row.exceptionNote,
    proofOfDelivery: row.proofOfDelivery,
    notes: row.notes,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerPhone: row.customerPhone,
    address:
      city && street && postalCode ? { city, street, postalCode } : null,
    total: row.total,
    paymentMethod: row.paymentMethod === "online" ? "online" : "cod",
    orderStatus: row.orderStatus ?? "pending",
    itemCount: mappedItems.reduce((sum, item) => sum + item.quantity, 0),
    items: mappedItems,
    history: history.map((entry) => ({
      ...entry,
      fromStatus: entry.fromStatus
        ? toStatus(entry.fromStatus)
        : null,
      toStatus: entry.toStatus ? toStatus(entry.toStatus) : null,
    })),
    allowedTransitions: FULFILLMENT_TRANSITIONS[status],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deliveredAt: row.deliveredAt,
  }
}

/* ==========================================================================
   COURIER VIEW
   ========================================================================== */

export async function getCourierShipmentsRepository(
  courierId: number,
  query: FulfillmentListQuery
) {
  const result = await getFulfillmentListRepository(query, { courierId })

  return result.rows.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    status: toStatus(row.status),
    customerName: row.customerName,
    customerPhone: null,
    city: row.city,
    itemCount: Number(row.itemCount ?? 0),
    trackingCode: null,
    failureReason: row.failureReason,
    updatedAt: row.updatedAt,
  }))
}

export async function getCourierShipmentDetailRepository(
  id: number,
  courierId: number
) {
  const detail = await getFulfillmentByIdRepository(id)

  if (!detail || detail.courierId !== courierId) return null

  return {
    id: detail.id,
    orderId: detail.orderId,
    status: detail.status,
    customerName: detail.customerName,
    customerPhone: detail.customerPhone,
    address: detail.address,
    items: detail.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
    })),
    notes: detail.notes,
    failureReason: detail.failureReason,
    proofOfDelivery: detail.proofOfDelivery,
    trackingCode: detail.trackingCode,
    history: detail.history,
  }
}

/* ==========================================================================
   FORM OPTIONS
   ========================================================================== */

export async function getFulfillmentFormOptionsRepository() {
  const activeWarehouses = await db
    .select({
      id: warehouses.id,
      name: warehouses.name,
      isDefault: warehouses.isDefault,
    })
    .from(warehouses)
    .where(eq(warehouses.isActive, true))
    .orderBy(desc(warehouses.isDefault), asc(warehouses.name))

  const staff = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .innerJoin(staffProfiles, eq(staffProfiles.userId, users.id))
    .where(and(eq(staffProfiles.isActive, true), eq(users.isActive, true)))
    .orderBy(asc(users.name))

  const couriers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .innerJoin(staffProfiles, eq(staffProfiles.userId, users.id))
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(
      and(
        eq(roles.key, "courier"),
        eq(roles.isSuperAdmin, false),
        eq(userRoles.isActive, true),
        eq(staffProfiles.isActive, true),
        eq(users.isActive, true),
        sql`${roles.deletedAt} IS NULL`
      )
    )
    .orderBy(asc(users.name))

  return { warehouses: activeWarehouses, staff, couriers }
}

/* ==========================================================================
   WAREHOUSE ALLOCATION
   ========================================================================== */

function readWarehouseStockTx(
  tx: DbTx,
  warehouseId: number,
  productId: number,
  variantId: number | null
): number | null {
  const row = tx
    .select({ stock: warehouseStock.stock })
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, warehouseId),
        eq(warehouseStock.productId, productId),
        variantId === null
          ? sql`${warehouseStock.variantId} IS NULL`
          : eq(warehouseStock.variantId, variantId)
      )
    )
    .get()

  return row ? Number(row.stock) : null
}

/**
 * Moves the already-reserved units of an order to the warehouse that will
 * fulfil it. Aggregate stock was deducted at checkout, so this is a pure
 * warehouse-to-warehouse relocation (no aggregate change) that keeps the
 * physical allocation in sync with the operational assignment.
 */
function allocateOrderToWarehouseTx(
  tx: DbTx,
  input: {
    orderId: number
    fulfillmentId: number
    fromWarehouseId: number | null
    toWarehouseId: number
    actorId: number
  }
) {
  const target = tx
    .select({ id: warehouses.id, isActive: warehouses.isActive })
    .from(warehouses)
    .where(eq(warehouses.id, input.toWarehouseId))
    .get()

  if (!target || !target.isActive) throw new Error("WAREHOUSE_NOT_FOUND")

  const fromWarehouseId =
    input.fromWarehouseId ?? getDefaultWarehouseIdTx(tx)

  if (fromWarehouseId === input.toWarehouseId) return

  const items = tx
    .select({
      productId: orderItems.productId,
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, input.orderId))
    .all()

  const targetIsDefault = Boolean(
    tx
      .select({ isDefault: warehouses.isDefault })
      .from(warehouses)
      .where(eq(warehouses.id, input.toWarehouseId))
      .get()?.isDefault
  )

  for (const item of items) {
    const variantId = item.variantId ?? null

    ensureWarehouseStockTx(tx, {
      warehouseId: input.toWarehouseId,
      productId: item.productId,
      variantId,
      initialStock: targetIsDefault ? undefined : 0,
    })

    const targetStock =
      readWarehouseStockTx(
        tx,
        input.toWarehouseId,
        item.productId,
        variantId
      ) ?? 0

    /* The reserved units may already physically sit in the target warehouse. */
    if (targetStock >= item.quantity) continue

    const transfer = item.quantity - targetStock

    const sourceStock = readWarehouseStockTx(
      tx,
      fromWarehouseId,
      item.productId,
      variantId
    )

    if (sourceStock === null || sourceStock < transfer) {
      throw new Error("WAREHOUSE_ALLOCATION_INSUFFICIENT")
    }

    applyWarehouseDeltaTx(tx, {
      warehouseId: fromWarehouseId,
      productId: item.productId,
      variantId,
      delta: -transfer,
      reason: `FULFILLMENT_${input.fulfillmentId}_TRANSFER_OUT`,
      sourceType: "transfer",
      sourceId: input.fulfillmentId,
      actorId: input.actorId,
      metadata: {
        toWarehouseId: input.toWarehouseId,
        orderId: input.orderId,
      },
    })

    insertInventoryMovementTx(tx, {
      warehouseId: fromWarehouseId,
      productId: item.productId,
      variantId,
      beforeStock: sourceStock,
      afterStock: sourceStock - transfer,
      reason: `FULFILLMENT_${input.fulfillmentId}_TRANSFER_OUT`,
      sourceType: "transfer",
      sourceId: input.fulfillmentId,
      actorId: input.actorId,
      metadata: {
        toWarehouseId: input.toWarehouseId,
        orderId: input.orderId,
      },
    })

    applyWarehouseDeltaTx(tx, {
      warehouseId: input.toWarehouseId,
      productId: item.productId,
      variantId,
      delta: transfer,
      reason: `FULFILLMENT_${input.fulfillmentId}_TRANSFER_IN`,
      sourceType: "transfer",
      sourceId: input.fulfillmentId,
      actorId: input.actorId,
      metadata: {
        fromWarehouseId,
        orderId: input.orderId,
      },
    })

    insertInventoryMovementTx(tx, {
      productId: item.productId,
      variantId,
      beforeStock: targetStock,
      afterStock: targetStock + transfer,
      reason: `FULFILLMENT_${input.fulfillmentId}_TRANSFER_IN`,
      sourceType: "transfer",
      sourceId: input.fulfillmentId,
      actorId: input.actorId,
      warehouseId: input.toWarehouseId,
      metadata: {
        fromWarehouseId,
        orderId: input.orderId,
      },
    })

    tx.insert(adminLogs)
      .values({
        adminId: input.actorId,
        action: "WAREHOUSE_ALLOCATION_TRANSFERRED",
        entity: "fulfillment",
        entityId: input.fulfillmentId,
        description: `${transfer} عدد از انبار #${fromWarehouseId} به انبار #${input.toWarehouseId} برای سفارش #${input.orderId} منتقل شد.`,
        metadata: JSON.stringify({
          orderId: input.orderId,
          productId: item.productId,
          variantId,
          fromWarehouseId,
          toWarehouseId: input.toWarehouseId,
          quantity: transfer,
        }),
        createdAt: new Date(),
      })
      .run()
  }
}

/* ==========================================================================
   ASSIGN
   ========================================================================== */

export function assignFulfillmentRepository(
  input: {
    fulfillmentId: number
    warehouseId?: number | null
    assignedUserId?: number | null
    courierId?: number | null
    courierName?: string | null
    courierPhone?: string | null
    trackingCode?: string | null
    note?: string | null
  },
  actorId: number
) {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: fulfillments.id,
        orderId: fulfillments.orderId,
        status: fulfillments.status,
        warehouseId: fulfillments.warehouseId,
        assignedUserId: fulfillments.assignedUserId,
        courierId: fulfillments.courierId,
        courierName: fulfillments.courierName,
        courierPhone: fulfillments.courierPhone,
        trackingCode: fulfillments.trackingCode,
      })
      .from(fulfillments)
      .where(eq(fulfillments.id, input.fulfillmentId))
      .get()

    if (!current) {
      return { success: false as const, message: "رکورد آماده‌سازی پیدا نشد." }
    }

    if (current.status === "delivered" || current.status === "canceled") {
      return {
        success: false as const,
        message: "سفارش در وضعیت نهایی قابل تخصیص نیست.",
      }
    }

    const now = new Date()
    const from = toStatus(current.status)

    const warehouseId = input.warehouseId ?? current.warehouseId
    const assignedUserId =
      input.assignedUserId === undefined
        ? current.assignedUserId
        : input.assignedUserId
    const courierId =
      input.courierId === undefined ? current.courierId : input.courierId

    const assigningCourier = Boolean(input.courierId)
    const preDispatch: FulfillmentStatus[] = [
      "pending_review",
      "assigned",
      "picking",
      "picked",
      "packing",
      "packed",
      "ready_for_dispatch",
      "exception",
    ]

    /*
     * Assignment must never move an in-transit shipment backwards. Courier
     * assignment only advances pre-dispatch work; later edits keep the current
     * operational status.
     */
    const nextStatus: FulfillmentStatus = assigningCourier
      ? preDispatch.includes(from)
        ? "courier_assigned"
        : from
      : preDispatch.includes(from)
        ? "assigned"
        : from

    /*
     * Relocate the reserved units before the assignment is written. A failure
     * aborts the whole transaction so the operational record can never point at
     * a warehouse that does not physically hold the goods.
     */
    if (preDispatch.includes(from) && warehouseId) {
      try {
        allocateOrderToWarehouseTx(tx, {
          orderId: current.orderId,
          fulfillmentId: input.fulfillmentId,
          fromWarehouseId: current.warehouseId,
          toWarehouseId: warehouseId,
          actorId,
        })
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "WAREHOUSE_ALLOCATION_INSUFFICIENT"
        ) {
          return {
            success: false as const,
            message:
              "موجودی کافی در انبار مبدأ برای انتقال به انبار انتخاب‌شده وجود ندارد.",
          }
        }

        return {
          success: false as const,
          message: "انبار انتخاب‌شده معتبر یا فعال نیست.",
        }
      }
    }

    const updated = tx
      .update(fulfillments)
      .set({
        warehouseId: warehouseId ?? null,
        assignedUserId: assignedUserId ?? null,
        courierId: courierId ?? null,
        courierName: input.courierName ?? current.courierName ?? null,
        courierPhone: input.courierPhone ?? current.courierPhone ?? null,
        trackingCode: input.trackingCode ?? current.trackingCode ?? null,
        status: nextStatus,
        assignedAt:
          assignedUserId || warehouseId ? now : undefined,
        courierAssignedAt: assigningCourier ? now : undefined,
        updatedAt: now,
      })
      .where(eq(fulfillments.id, input.fulfillmentId))
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "رکورد آماده‌سازی هم‌زمان تغییر کرده است.",
      }
    }

    tx.insert(fulfillmentHistory)
      .values({
        fulfillmentId: input.fulfillmentId,
        eventType: "assignment",
        fromStatus: from,
        toStatus: nextStatus,
        actorId,
        note:
          input.note ??
          (assigningCourier
            ? "پیک به سفارش تخصیص یافت."
            : "انبار/کارمند آماده‌سازی تخصیص یافت."),
        metadata: JSON.stringify({
          warehouseId: warehouseId ?? null,
          assignedUserId: assignedUserId ?? null,
          courierId: courierId ?? null,
          trackingCode: input.trackingCode ?? null,
        }),
        createdAt: now,
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "FULFILLMENT_ASSIGNED",
        entity: "fulfillment",
        entityId: input.fulfillmentId,
        description: `تخصیص آماده‌سازی سفارش #ORD-${current.orderId} به‌روزرسانی شد.`,
        metadata: JSON.stringify({
          before: { status: from },
          after: { status: nextStatus },
          warehouseId: warehouseId ?? null,
          assignedUserId: assignedUserId ?? null,
          courierId: courierId ?? null,
        }),
        createdAt: now,
      })
      .run()

    onFulfillmentAssignedTx(tx, {
      fulfillmentId: input.fulfillmentId,
      orderId: current.orderId,
      status: nextStatus,
      assignedUserId: assignedUserId ?? null,
      courierId: courierId ?? null,
      actorId,
    })

    if (assigningCourier) {
      notifyOrderCustomerTx(tx, {
        orderId: current.orderId,
        type: "order.courier_assigned",
        title: "پیک سفارش شما تعیین شد",
        body: `برای سفارش #ORD-${current.orderId} پیک تعیین شد و به‌زودی ارسال آغاز می‌شود.`,
        priority: "normal",
        dedupeKey: `customer:fulfillment:${input.fulfillmentId}:courier_assigned:${nextStatus}`,
      })
    }

    const nextTrackingCode =
      input.trackingCode?.trim() || current.trackingCode

    if (
      input.trackingCode?.trim() &&
      input.trackingCode.trim() !== current.trackingCode
    ) {
      notifyOrderCustomerTx(tx, {
        orderId: current.orderId,
        type: "order.tracking_available",
        title: "کد رهگیری سفارش ثبت شد",
        body: `کد رهگیری سفارش #ORD-${current.orderId}: ${nextTrackingCode}`,
        priority: "high",
        dedupeKey: `customer:fulfillment:${input.fulfillmentId}:tracking:${nextTrackingCode}`,
      })
    }

    return {
      success: true as const,
      message: assigningCourier
        ? "پیک با موفقیت تخصیص یافت."
        : "تخصیص آماده‌سازی با موفقیت ثبت شد.",
      fulfillmentId: input.fulfillmentId,
    }
  })
}

/* ==========================================================================
   TRANSITION
   ========================================================================== */

export function advanceFulfillmentRepository(
  input: FulfillmentTransitionInput,
  actorId: number,
  options?: { courierOnly?: boolean }
) {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: fulfillments.id,
        orderId: fulfillments.orderId,
        status: fulfillments.status,
        courierId: fulfillments.courierId,
        failureReason: fulfillments.failureReason,
        proofOfDelivery: fulfillments.proofOfDelivery,
        trackingCode: fulfillments.trackingCode,
        version: fulfillments.version,
        orderStatus: orders.status,
        paymentMethod: orders.paymentMethod,
      })
      .from(fulfillments)
      .innerJoin(orders, eq(orders.id, fulfillments.orderId))
      .where(eq(fulfillments.id, input.fulfillmentId))
      .get()

    if (!current) {
      return { success: false as const, message: "رکورد آماده‌سازی پیدا نشد." }
    }

    if (options?.courierOnly && current.courierId !== actorId) {
      return {
        success: false as const,
        message: "این مرسوله به شما تخصیص داده نشده است.",
      }
    }

    const from = toStatus(current.status)
    const to = input.status

    if (from === to) {
      return {
        success: false as const,
        message: "این مرحله قبلاً ثبت شده است.",
      }
    }

    const allowed = options?.courierOnly
      ? canCourierTransition(from, to)
      : canTransitionFulfillment(from, to)

    if (!allowed) {
      return {
        success: false as const,
        message: "تغییر وضعیت درخواستی برای این مرحله مجاز نیست.",
      }
    }

    if (current.orderStatus === "canceled" && to !== "canceled") {
      return {
        success: false as const,
        message: "سفارش لغو شده و عملیات آماده‌سازی آن متوقف است.",
      }
    }

    if (to === "failed_delivery" && !input.failureReason?.trim()) {
      return {
        success: false as const,
        message: "ثبت دلیل تحویل ناموفق الزامی است.",
      }
    }

    if (to === "courier_assigned" && !current.courierId) {
      return {
        success: false as const,
        message: "ابتدا پیک را به سفارش تخصیص دهید.",
      }
    }

    const now = new Date()

    const timestamp: Record<string, Date | null> = {}
    if (to === "picking") timestamp.pickingStartedAt = now
    if (to === "picked") timestamp.pickedAt = now
    if (to === "packed") timestamp.packedAt = now
    if (to === "ready_for_dispatch") timestamp.readyAt = now
    if (to === "courier_assigned") timestamp.courierAssignedAt = now
    if (to === "picked_up") timestamp.pickedUpAt = now
    if (to === "delivered") timestamp.deliveredAt = now
    if (to === "failed_delivery" || to === "exception") {
      timestamp.failedAt = to === "failed_delivery" ? now : null
    }

    const updated = tx
      .update(fulfillments)
      .set({
        status: to,
        version: sql`${fulfillments.version} + 1`,
        notes: input.note?.trim() ? input.note.trim().slice(0, 2000) : undefined,
        failureReason:
          to === "failed_delivery"
            ? input.failureReason!.trim().slice(0, 500)
            : to === "exception"
              ? input.failureReason?.trim() || current.failureReason
              : undefined,
        exceptionNote:
          to === "exception"
            ? input.exceptionNote?.trim().slice(0, 1000) ?? null
            : undefined,
        proofOfDelivery:
          to === "delivered"
            ? input.proofOfDelivery?.trim().slice(0, 1000) ?? null
            : undefined,
        trackingCode:
          input.trackingCode?.trim() || current.trackingCode,
        ...timestamp,
        updatedAt: now,
      })
      .where(
        and(eq(fulfillments.id, input.fulfillmentId), eq(fulfillments.status, from))
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "وضعیت هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    tx.insert(fulfillmentHistory)
      .values({
        fulfillmentId: input.fulfillmentId,
        eventType: "status_changed",
        fromStatus: from,
        toStatus: to,
        actorId,
        note:
          input.note?.trim() ||
          input.failureReason?.trim() ||
          input.exceptionNote?.trim() ||
          null,
        metadata: JSON.stringify({
          proofOfDelivery: input.proofOfDelivery ?? null,
          trackingCode: input.trackingCode ?? null,
        }),
        createdAt: now,
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "FULFILLMENT_STATUS_CHANGED",
        entity: "fulfillment",
        entityId: input.fulfillmentId,
        description: `وضعیت آماده‌سازی سفارش #ORD-${current.orderId}: ${from} → ${to}`,
        metadata: JSON.stringify({
          before: { status: from },
          after: { status: to },
          failureReason: input.failureReason ?? null,
          note: input.note ?? null,
        }),
        createdAt: now,
      })
      .run()

    /* Synchronise the customer-facing order status where operationally safe. */
    if (to === "picked_up" || to === "out_for_delivery") {
      if (
        current.orderStatus !== "shipped" &&
        current.orderStatus !== "delivered" &&
        current.orderStatus !== "canceled"
      ) {
        const orderUpdate = tx
          .update(orders)
          .set({ status: "shipped" })
          .where(and(eq(orders.id, current.orderId), eq(orders.status, current.orderStatus ?? "processing")))
          .run()

        if (orderUpdate.changes === 1) {
          tx.insert(orderStatusHistory)
            .values({
              orderId: current.orderId,
              fromStatus: current.orderStatus,
              toStatus: "shipped",
              eventType: "status_change",
              changedBy: actorId,
              note: "تحویل مرسوله به پیک ثبت شد.",
              createdAt: now,
            })
            .run()

          onOrderShippedTx(tx, {
            orderId: current.orderId,
            actorId,
            paymentMethod:
              current.paymentMethod === "online" ? "online" : "cod",
          })
        }
      }
    }

    if (to === "delivered") {
      if (current.orderStatus !== "delivered" && current.orderStatus !== "canceled") {
        tx.update(orders)
          .set({ status: "delivered" })
          .where(eq(orders.id, current.orderId))
          .run()

        tx.insert(orderStatusHistory)
          .values({
            orderId: current.orderId,
            fromStatus: current.orderStatus,
            toStatus: "delivered",
            eventType: "status_change",
            changedBy: actorId,
            note: input.note?.trim() || "تحویل موفق توسط پیک ثبت شد.",
            createdAt: now,
          })
          .run()

        onOrderDeliveredTx(tx, {
          orderId: current.orderId,
          actorId,
        })
      }
    }

    if (to === "failed_delivery") {
      onFulfillmentFailedTx(tx, {
        fulfillmentId: input.fulfillmentId,
        orderId: current.orderId,
        reason: input.failureReason!.trim(),
        actorId,
      })
    }

    if (to === "exception") {
      onFulfillmentExceptionTx(tx, {
        fulfillmentId: input.fulfillmentId,
        orderId: current.orderId,
        reason: input.failureReason?.trim() || input.exceptionNote?.trim() || "",
        actorId,
      })
    }

    const updatedTrackingCode = input.trackingCode?.trim()

    if (updatedTrackingCode && updatedTrackingCode !== current.trackingCode) {
      notifyOrderCustomerTx(tx, {
        orderId: current.orderId,
        type: "order.tracking_available",
        title: "کد رهگیری سفارش ثبت شد",
        body: `کد رهگیری سفارش #ORD-${current.orderId}: ${updatedTrackingCode}`,
        priority: "high",
        dedupeKey: `customer:fulfillment:${input.fulfillmentId}:tracking:${updatedTrackingCode}`,
      })
    }

    const effectiveTrackingCode = updatedTrackingCode || current.trackingCode
    const trackingSuffix = effectiveTrackingCode
      ? ` کد رهگیری: ${effectiveTrackingCode}`
      : ""

    const customerEvent:
      | { type: string; title: string; body: string; priority?: "normal" | "high" }
      | null =
      to === "courier_assigned"
        ? {
            type: "order.courier_assigned",
            title: "پیک سفارش شما تعیین شد",
            body: `سفارش #ORD-${current.orderId} به پیک تحویل داده می‌شود.`,
            priority: "normal",
          }
        : to === "picked_up"
          ? {
              type: "order.picked_up",
              title: "مرسوله شما تحویل پیک شد",
              body: `مرسوله سفارش #ORD-${current.orderId} توسط پیک دریافت شد.${trackingSuffix}`,
              priority: "normal",
            }
          : to === "out_for_delivery"
            ? {
                type: "order.out_for_delivery",
                title: "مرسوله شما در مسیر تحویل است",
                body: `مرسوله سفارش #ORD-${current.orderId} در مسیر تحویل قرار گرفت.${trackingSuffix}`,
                priority: "normal",
              }
            : to === "delivered"
              ? {
                  type: "order.delivered",
                  title: "سفارش شما تحویل شد",
                  body: `سفارش #ORD-${current.orderId} با موفقیت تحویل داده شد. لطفاً دریافت آن را تأیید کنید.`,
                  priority: "high",
                }
              : to === "failed_delivery"
                ? {
                    type: "order.delivery_failed",
                    title: "تحویل سفارش ناموفق بود",
                    body: `تلاش برای تحویل سفارش #ORD-${current.orderId} ناموفق بود. پشتیبانی برای هماهنگی مجدد با شما تماس می‌گیرد.`,
                    priority: "high",
                  }
                : to === "exception"
                  ? {
                      type: "order.shipping_exception",
                      title: "اختلال در روند ارسال سفارش",
                      body: `در روند ارسال سفارش #ORD-${current.orderId} اختلالی ثبت شد. پشتیبانی در حال بررسی است.`,
                      priority: "high",
                    }
                  : null

    if (customerEvent) {
      notifyOrderCustomerTx(tx, {
        orderId: current.orderId,
        ...customerEvent,
        dedupeKey: `customer:fulfillment:${input.fulfillmentId}:${to}:${current.version}`,
      })
    }

    return {
      success: true as const,
      message: "وضعیت آماده‌سازی به‌روزرسانی شد.",
      fulfillmentId: input.fulfillmentId,
      status: to,
    }
  })
}
