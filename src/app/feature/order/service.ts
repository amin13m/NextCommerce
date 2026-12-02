import { db } from "@/db"
import { adminLogs, orders } from "@/db/schema"
import { eq } from "drizzle-orm"

import {
  canTransitionOrder,
  ORDER_STATUS_META,
  ORDER_STATUS_TRANSITIONS,
  type AdminOrderDetail,
  type AdminOrderListItem,
  type OrderListQuery,
  type OrderListResult,
  type OrderStatus,
} from "./types"
import type { UpdateOrderStatusInput } from "./schema"

import {
  getOrderByIdRepository,
  getOrdersRepository,
} from "./repository"

function toStatus(value: string | null): OrderStatus {
  return (value ?? "pending") as OrderStatus
}

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getAdminOrders(
  query: OrderListQuery
): Promise<OrderListResult> {
  const { rows, total, page, pageSize } = await getOrdersRepository(query)

  const items: AdminOrderListItem[] = rows.map((row) => ({
    id: row.id,
    total: row.total,
    status: toStatus(row.status),
    paymentStatus: (row.paymentStatus ?? null) as AdminOrderListItem["paymentStatus"],
    createdAt: row.createdAt,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    itemCount: Number(row.itemCount ?? 0),
  }))

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

/* ==========================================================================
   DETAIL
   ========================================================================== */

export async function getAdminOrderDetail(
  id: number
): Promise<AdminOrderDetail | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null
  }

  const result = await getOrderByIdRepository(id)

  if (!result) {
    return null
  }

  const status = toStatus(result.row.status)

  return {
    id: result.row.id,
    customerId: result.row.userId,
    customerName: result.row.customerName,
    customerEmail: result.row.customerEmail,
    customerPhone: null,
    address:
      result.row.city && result.row.street && result.row.postalCode
        ? {
            city: result.row.city,
            street: result.row.street,
            postalCode: result.row.postalCode,
          }
        : null,
    total: result.row.total,
    status,
    paymentStatus: result.paymentStatus as AdminOrderDetail["paymentStatus"],
    createdAt: result.row.createdAt,
    itemCount: result.itemCount,
    items: result.items.map((item) => ({
      ...item,
      lineTotal: item.quantity * item.unitPrice,
    })),
    payments: result.payments,
    history: result.history,
    allowedTransitions: ORDER_STATUS_TRANSITIONS[status],
  }
}

/* ==========================================================================
   STATUS UPDATE
   ========================================================================== */

export type OrderMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }

export async function updateOrderStatusService(
  input: UpdateOrderStatusInput,
  adminId: number
): Promise<OrderMutationResult> {
  const current = db
    .select({ id: orders.id, status: orders.status })
    .from(orders)
    .where(eq(orders.id, input.orderId))
    .limit(1)
    .all()

  const order = current[0]

  if (!order) {
    return { success: false, message: "سفارش موردنظر پیدا نشد." }
  }

  const from = toStatus(order.status)

  if (from === input.status) {
    return { success: false, message: "سفارش در همین وضعیت قرار دارد." }
  }

  if (!canTransitionOrder(from, input.status)) {
    return {
      success: false,
      message: `تغییر وضعیت از «${ORDER_STATUS_META[from].label}» به «${ORDER_STATUS_META[input.status].label}» مجاز نیست.`,
    }
  }

  db.transaction((tx) => {
    tx.update(orders)
      .set({ status: input.status })
      .where(eq(orders.id, input.orderId))
      .run()

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "ORDER_STATUS_CHANGED",
        entity: "order",
        entityId: input.orderId,
        description:
          `وضعیت از «${ORDER_STATUS_META[from].label}» به «${ORDER_STATUS_META[input.status].label}» تغییر کرد` +
          (input.note ? ` — ${input.note}` : ""),
      })
      .run()
  })

  return {
    success: true,
    message: `وضعیت سفارش به «${ORDER_STATUS_META[input.status].label}» تغییر یافت.`,
  }
}

export { getOrderStatusCountsRepository } from "./repository"
