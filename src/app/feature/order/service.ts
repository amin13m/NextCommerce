import { db } from "@/db"
import { adminLogs, orderStatusHistory, orders } from "@/db/schema"
import { and, eq } from "drizzle-orm"

import { getPaymentProvider } from "@/app/feature/payment/providers"
import { getOrderSettings } from "@/app/feature/settings/service"
import { syncFulfillmentForOrderStatusTx } from "@/app/feature/fulfillment/repository"
import { notifyOrderCustomerTx } from "@/app/feature/notifications/order-events"
import {
  onOrderConfirmedTx,
  onOrderDeliveredTx,
  onOrderShippedTx,
} from "@/app/feature/tasks/events"

import {
  getAllowedOrderTransitions,
  ORDER_STATUS_META,
  type AdminOrderDetail,
  type AdminOrderListItem,
  type OrderListQuery,
  type OrderListResult,
  type OrderPaymentMethod,
  type OrderStatus,
} from "./types"
import type { UpdateOrderStatusInput } from "./schema"

import {
  cancelOrderAsAdminRepository,
  getOrderByIdRepository,
  getOrderForAdminCancellationRepository,
  getOrdersRepository,
} from "./repository"

function toStatus(value: string | null): OrderStatus {
  return (value ?? "pending") as OrderStatus
}

function toPaymentMethod(
  value: string | null
): OrderPaymentMethod {
  return value === "online" ? "online" : "cod"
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
    paymentMethod: toPaymentMethod(row.paymentMethod),
    paymentStatus: (row.paymentStatus ??
      null) as AdminOrderListItem["paymentStatus"],
    paymentCollectedAt: row.paymentCollectedAt
      ? new Date(Number(row.paymentCollectedAt) * 1000)
      : null,
    customerConfirmedAt: row.customerConfirmedAt,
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
  const paymentMethod = toPaymentMethod(result.row.paymentMethod)
  const orderSettings = await getOrderSettings()

  let allowedTransitions = getAllowedOrderTransitions(
    status,
    paymentMethod
  )

  if (!orderSettings.adminCancellationEnabled) {
    allowedTransitions = allowedTransitions.filter(
      (transition) => transition !== "canceled"
    )
  }

  if (
    status === "pending" &&
    paymentMethod === "cod" &&
    !orderSettings.codAdminConfirmationEnabled
  ) {
    allowedTransitions = allowedTransitions.filter(
      (transition) => transition !== "processing"
    )
  }

  const city =
    result.row.shippingCity ??
    result.row.addressCity
  const street =
    result.row.shippingStreet ??
    result.row.addressStreet
  const postalCode =
    result.row.shippingPostalCode ??
    result.row.addressPostalCode

  /*
   * A COD order must expose its genuine COD payment, not merely the newest
   * payment row. Legacy/seeded orders may contain a payment whose gateway was
   * stored incorrectly; selecting by gateway keeps the collection action from
   * targeting (and being rejected as) a non-COD payment.
   */
  const codPayment =
    paymentMethod === "cod"
      ? result.payments.find((payment) => payment.gateway === "cod") ?? null
      : null

  return {
    id: result.row.id,
    customerId: result.row.userId,
    customerName: result.row.customerName,
    customerEmail: result.row.customerEmail,
    customerPhone: result.row.customerPhone ?? null,
    address:
      city && street && postalCode
        ? { city, street, postalCode }
        : null,
    total: result.row.total,
    status,
    paymentMethod,
    paymentStatus:
      paymentMethod === "cod"
        ? (codPayment?.status ?? null)
        : (result.paymentStatus as AdminOrderDetail["paymentStatus"]),
    paymentCollectedAt: codPayment?.collectedAt ?? null,
    customerConfirmedAt: result.row.customerConfirmedAt,
    createdAt: result.row.createdAt,
    itemCount: result.itemCount,
    items: result.items.map((item) => ({
      ...item,
      lineTotal: item.quantity * item.unitPrice,
    })),
    payments: result.payments,
    statusHistory: result.statusHistory.map((entry) => ({
      ...entry,
      fromStatus: entry.fromStatus
        ? toStatus(entry.fromStatus)
        : null,
      toStatus: toStatus(entry.toStatus),
      eventType: entry.eventType as
        | "status_change"
        | "customer_confirmation",
    })),
    auditTrail: result.auditTrail,
    customerConfirmedByName:
      result.row.customerConfirmedByName ?? null,
    codPayment,
    allowedTransitions,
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
  const current = await getOrderForAdminCancellationRepository(
    input.orderId
  )

  if (!current) {
    return { success: false, message: "سفارش موردنظر پیدا نشد." }
  }

  const from = toStatus(current.order.status)
  const paymentMethod = toPaymentMethod(
    current.order.paymentMethod
  )
  const orderSettings = await getOrderSettings()

  if (from === input.status) {
    return { success: false, message: "سفارش در همین وضعیت قرار دارد." }
  }

  if (
    input.status === "canceled" &&
    !orderSettings.adminCancellationEnabled
  ) {
    return {
      success: false,
      message:
        "لغو سفارش توسط مدیر در حال حاضر در تنظیمات فروشگاه غیرفعال شده است.",
    }
  }

  if (
    from === "pending" &&
    paymentMethod === "cod" &&
    input.status === "processing" &&
    !orderSettings.codAdminConfirmationEnabled
  ) {
    return {
      success: false,
      message:
        "تأیید سفارش‌های پرداخت در محل توسط مدیر در تنظیمات فروشگاه غیرفعال شده است.",
    }
  }

  const allowed = getAllowedOrderTransitions(from, paymentMethod)

  if (!allowed.includes(input.status)) {
    const reason =
      from === "pending" && paymentMethod === "online"
        ? "سفارش آنلاین تا پیش از تأیید پرداخت قابل پردازش نیست."
        : `تغییر وضعیت از «${ORDER_STATUS_META[from].label}» به «${ORDER_STATUS_META[input.status].label}» مجاز نیست.`

    return { success: false, message: reason }
  }

  if (input.status === "canceled") {
    return cancelOrderAsAdmin(input, adminId, current)
  }

  const now = new Date()

  const updated = db.transaction((tx) => {
    const changed = tx
      .update(orders)
      .set({ status: input.status })
      .where(
        and(
          eq(orders.id, input.orderId),
          eq(orders.status, from)
        )
      )
      .run()

    if (changed.changes !== 1) {
      return false
    }

    tx.insert(orderStatusHistory)
      .values({
        orderId: input.orderId,
        fromStatus: from,
        toStatus: input.status,
        eventType: "status_change",
        changedBy: adminId,
        note: input.note ?? "تغییر وضعیت توسط مدیر",
        createdAt: now,
      })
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
        metadata: JSON.stringify({
          before: { status: from },
          after: { status: input.status },
          paymentMethod,
          note: input.note ?? null,
        }),
        createdAt: now,
      })
      .run()

    if (input.status === "paid" || input.status === "processing") {
      onOrderConfirmedTx(tx, {
        orderId: input.orderId,
        actorId: adminId,
        eventType: "order.processing",
      })

      notifyOrderCustomerTx(tx, {
        orderId: input.orderId,
        type: "order.processing",
        title: "سفارش شما در حال آماده‌سازی است",
        body: `سفارش #ORD-${input.orderId} تأیید شد و برای آماده‌سازی در جریان است.`,
        priority: "normal",
        dedupeKey: `customer:order:${input.orderId}:processing`,
      })
    } else if (input.status === "shipped") {
      onOrderShippedTx(tx, {
        orderId: input.orderId,
        actorId: adminId,
        paymentMethod,
      })

      notifyOrderCustomerTx(tx, {
        orderId: input.orderId,
        type: "order.shipped",
        title: "سفارش شما ارسال شد",
        body: `سفارش #ORD-${input.orderId} تحویل پیک شد و در مسیر ارسال است.`,
        priority: "high",
        dedupeKey: `customer:order:${input.orderId}:shipped`,
      })
    } else if (input.status === "delivered") {
      onOrderDeliveredTx(tx, {
        orderId: input.orderId,
        actorId: adminId,
      })

      notifyOrderCustomerTx(tx, {
        orderId: input.orderId,
        type: "order.delivered",
        title: "سفارش شما تحویل شد",
        body: `سفارش #ORD-${input.orderId} تحویل داده شد. لطفاً دریافت آن را تأیید کنید.`,
        priority: "high",
        dedupeKey: `customer:order:${input.orderId}:delivered`,
      })
    }

    syncFulfillmentForOrderStatusTx(
      tx,
      input.orderId,
      input.status,
      adminId
    )

    return true
  })

  if (!updated) {
    return {
      success: false,
      message:
        "وضعیت سفارش هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
    }
  }

  return {
    success: true,
    message: `وضعیت سفارش به «${ORDER_STATUS_META[input.status].label}» تغییر یافت.`,
  }
}

async function cancelOrderAsAdmin(
  input: UpdateOrderStatusInput,
  adminId: number,
  current: Awaited<
    ReturnType<typeof getOrderForAdminCancellationRepository>
  >
): Promise<OrderMutationResult> {
  if (!current) {
    return { success: false, message: "سفارش موردنظر پیدا نشد." }
  }

  const { order, payment } = current
  let paymentRefunded = false

  if (
    payment?.status === "success" &&
    payment.gateway !== "cod"
  ) {
    const provider = getPaymentProvider(payment.gateway)

    if (!provider) {
      return {
        success: false,
        message:
          "درگاه پرداخت این سفارش از بازگشت وجه پشتیبانی نمی‌کند.",
      }
    }

    const refund = await provider
      .refund({
        reference: payment.authority ?? "",
        amount: payment.amount,
        transactionId: payment.transactionId,
      })
      .catch(() => ({
        success: false as const,
        responseCode: "REFUND_PROVIDER_ERROR",
        message:
          "ارتباط با درگاه برای بازگشت وجه برقرار نشد.",
      }))

    if (!refund.success) {
      return { success: false, message: refund.message }
    }

    paymentRefunded = true
  }

  const result = cancelOrderAsAdminRepository(
    order.id,
    adminId,
    {
      paymentRefunded,
      note: input.note,
    }
  )

  return result
}

export { getOrderStatusCountsRepository } from "./repository"
