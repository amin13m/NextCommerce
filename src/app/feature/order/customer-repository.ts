import {
  and,
  asc,
  desc,
  eq,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  addresses,
  adminLogs,
  cartItems,
  carts,
  inventoryLogs,
  orderItems,
  orderStatusHistory,
  orders,
  payments,
  productVariants,
  products,
  users,
} from "@/db/schema"

import type { CustomerOrderQuery } from "./types"
import { restoreCancelledStock } from "./stock"
import { onOrderCreatedTx, onOrderCancelledTx } from "@/app/feature/tasks/events"
import { applyStockChangeTx } from "@/app/feature/inventory/stock-ledger"
import { syncFulfillmentCanceledForOrderTx } from "@/app/feature/fulfillment/repository"
import { notifyOrderCustomerTx } from "@/app/feature/notifications/order-events"
import {
  checkCouponTx,
  findCouponByCodeTx,
  redeemCouponTx,
} from "@/app/feature/coupon/repository"

class CouponRedemptionError extends Error {}

export async function getCustomerOrdersRepository(
  userId: number,
  query: CustomerOrderQuery
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50)

  const conditions: SQL[] = [eq(orders.userId, userId)]

  if (query.status && query.status !== "all") {
    conditions.push(eq(orders.status, query.status))
  }

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(sql`CAST(${orders.id} AS TEXT) LIKE ${term}`)
  }

  const where = and(...conditions)

  const rows = await db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
      itemCount: sql<number>`(
        SELECT COALESCE(SUM(oi.quantity), 0)
        FROM order_items oi
        WHERE oi.order_id = ${orders.id}
      )`,
      paymentStatus: sql<string | null>`(
        SELECT p.status
        FROM payments p
        WHERE p.order_id = ${orders.id}
        ORDER BY p.id DESC
        LIMIT 1
      )`,
    })
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(orders)
    .where(where)

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getCustomerOrderStatsRepository(userId: number) {
  return db
    .select({
      status: orders.status,
      count: sql<number>`COUNT(*)`,
      total: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
    })
    .from(orders)
    .where(eq(orders.userId, userId))
    .groupBy(orders.status)
}

export async function getCustomerOrderDetailRepository(
  userId: number,
  orderId: number
) {
  const rows = await db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      customerConfirmedAt: orders.customerConfirmedAt,
      customerConfirmedBy: orders.customerConfirmedBy,
      createdAt: orders.createdAt,
      shippingCity: orders.shippingCity,
      shippingStreet: orders.shippingStreet,
      shippingPostalCode: orders.shippingPostalCode,
      addressCity: addresses.city,
      addressStreet: addresses.street,
      addressPostalCode: addresses.postalCode,
      paymentStatus: sql<string | null>`(
        SELECT p.status
        FROM payments p
        WHERE p.order_id = ${orders.id}
        ORDER BY p.id DESC
        LIMIT 1
      )`,
    })
    .from(orders)
    .leftJoin(addresses, eq(addresses.id, orders.addressId))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)

  if (!rows[0]) {
    return null
  }

  const items = await db
    .select({
      id: orderItems.id,
      productId: orderItems.productId,
      productName: products.name,
      productSlug: products.slug,
      quantity: orderItems.quantity,
      unitPrice: orderItems.price,
    })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.id))

  const paymentRows = await db
    .select({
      id: payments.id,
      gateway: payments.gateway,
      status: payments.status,
      authority: payments.authority,
      transactionId: payments.transactionId,
      expiresAt: payments.expiresAt,
      collectedAt: payments.collectedAt,
    })
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .orderBy(desc(payments.id))
    .limit(1)

  const history = await db
    .select({
      id: orderStatusHistory.id,
      fromStatus: orderStatusHistory.fromStatus,
      toStatus: orderStatusHistory.toStatus,
      eventType: orderStatusHistory.eventType,
      changedBy: orderStatusHistory.changedBy,
      note: orderStatusHistory.note,
      createdAt: orderStatusHistory.createdAt,
    })
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, orderId))
    .orderBy(asc(orderStatusHistory.createdAt), asc(orderStatusHistory.id))

  return {
    row: rows[0],
    items,
    payment: paymentRows[0] ?? null,
    history,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
  }
}

/* ==========================================================================
   CHECKOUT
   ========================================================================== */

type OrderLine = {
  productId: number
  variantId: number | null
  quantity: number
  unitPrice: number
}

type AddressSnapshot = {
  id: number
  city: string
  street: string
  postalCode: string
}

type CreateOrderResult =
  | { success: true; orderId: number; total: number }
  | { success: false; message: string }

export type OrderPaymentIntent =
  | { method: "cod" }
  | {
      method: "online"
      reference: string
      expiresAt: Date
      metadata: string
      gateway: string
    }

/**
 * Creates an order from the authenticated user's cart inside one transaction.
 * Prices and stock are re-read from the database; the client never supplies
 * totals. Stock is decremented and cart items are cleared atomically.
 */
export function createOrderFromCartRepository(
  userId: number,
  address: AddressSnapshot,
  lines: OrderLine[],
  paymentIntent: OrderPaymentIntent,
  couponCode?: string | null
): CreateOrderResult {
  try {
    return db.transaction((tx) => {
    if (lines.length === 0) {
      return { success: false as const, message: "سبد خرید شما خالی است." }
    }

    let total = 0
    const stockChanges = new Map<
      string,
      {
        productId: number
        variantId: number | null
        before: number
        after: number
      }
    >()

    const reserveStock = (
      productId: number,
      variantId: number | null,
      available: number,
      quantity: number
    ) => {
      const key = `${productId}:${variantId ?? "base"}`
      const existing = stockChanges.get(key)
      const before = existing?.after ?? available
      const after = before - quantity

      if (after < 0) return false

      stockChanges.set(key, { productId, variantId, before, after })

      return true
    }

    const pricedLines: Array<{
      productId: number
      variantId: number | null
      quantity: number
      price: number
    }> = []

    for (const line of lines) {
      const product = tx
        .select({
          id: products.id,
          name: products.name,
          price: products.price,
          discount: products.discount,
          stock: products.stock,
          status: products.status,
          deletedAt: products.deletedAt,
        })
        .from(products)
        .where(eq(products.id, line.productId))
        .get()

      if (!product || product.deletedAt || product.status !== "active") {
        return {
          success: false as const,
          message: "یکی از محصولات سبد خرید دیگر قابل خرید نیست.",
        }
      }

      let unitPrice = product.price

      if (line.variantId !== null) {
        const variant = tx
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
            price: productVariants.price,
            stock: productVariants.stock,
            isActive: productVariants.isActive,
          })
          .from(productVariants)
          .where(eq(productVariants.id, line.variantId))
          .get()

        if (
          !variant ||
          variant.productId !== product.id ||
          !variant.isActive
        ) {
          return {
            success: false as const,
            message: "تنوع انتخاب‌شده برای یکی از محصولات پیدا نشد.",
          }
        }

        if (variant.price != null) {
          unitPrice = variant.price
        }

        const stock = variant.stock ?? product.stock
        const stockVariantId =
          variant.stock == null ? null : variant.id

        if (
          stock < line.quantity ||
          !reserveStock(
            product.id,
            stockVariantId,
            stock,
            line.quantity
          )
        ) {
          return {
            success: false as const,
            message: `موجودی «${product.name}» کافی نیست.`,
          }
        }
      } else {
        if (
          product.stock < line.quantity ||
          !reserveStock(product.id, null, product.stock, line.quantity)
        ) {
          return {
            success: false as const,
            message: "موجودی یکی از محصولات سبد خرید کافی نیست.",
          }
        }
      }

      const finalUnitPrice = Math.max(
        0,
        unitPrice - Math.floor((unitPrice * product.discount) / 100)
      )

      pricedLines.push({
        productId: product.id,
        variantId: line.variantId,
        quantity: line.quantity,
        price: finalUnitPrice,
      })

      total += finalUnitPrice * line.quantity
    }

    const subtotal = total

    let coupon:
      | { id: number; code: string; discountAmount: number }
      | null = null

    if (couponCode) {
      const found = findCouponByCodeTx(tx, couponCode)

      if (!found) {
        return { success: false as const, message: "کد تخفیف معتبر نیست." }
      }

      const check = checkCouponTx(tx, {
        couponId: found.id,
        userId,
        subtotal,
      })

      if (!check.ok) {
        return { success: false as const, message: check.message }
      }

      coupon = {
        id: found.id,
        code: found.code,
        discountAmount: check.discountAmount,
      }
    }

    const discountTotal = coupon?.discountAmount ?? 0
    const finalTotal = Math.max(0, subtotal - discountTotal)

    const order = tx
      .insert(orders)
      .values({
        userId,
        addressId: address.id,
        total: finalTotal,
        subtotal,
        discountTotal,
        couponId: coupon?.id ?? null,
        couponCode: coupon?.code ?? null,
        status: "pending",
        paymentMethod: paymentIntent.method,
        stockReserved: true,
        shippingCity: address.city,
        shippingStreet: address.street,
        shippingPostalCode: address.postalCode,
      })
      .returning({ id: orders.id })
      .get()

    if (coupon) {
      const redeemed = redeemCouponTx(tx, {
        couponId: coupon.id,
        userId,
        orderId: order.id,
        subtotal,
        code: coupon.code,
      })

      if (!redeemed.ok) {
        // Same-transaction re-check should never fail; roll everything back.
        throw new CouponRedemptionError(redeemed.message)
      }
    }

    tx.insert(orderItems)
      .values(
        pricedLines.map((line) => ({
          orderId: order.id,
          productId: line.productId,
          variantId: line.variantId,
          quantity: line.quantity,
          price: line.price,
        }))
      )
      .run()

    if (paymentIntent.method === "cod") {
      tx.insert(payments)
        .values({
          orderId: order.id,
          amount: finalTotal,
          gateway: "cod",
          status: "pending",
          createdAt: new Date(),
        })
        .run()
    } else {
      tx.insert(payments)
        .values({
          orderId: order.id,
          amount: finalTotal,
          gateway: paymentIntent.gateway,
          status: "pending",
          authority: paymentIntent.reference,
          expiresAt: paymentIntent.expiresAt,
          metadata: paymentIntent.metadata,
          createdAt: new Date(),
        })
        .run()
    }

    tx.insert(orderStatusHistory)
      .values({
        orderId: order.id,
        fromStatus: null,
        toStatus: "pending",
        note: "سفارش ثبت شد.",
        createdAt: new Date(),
      })
      .run()

    for (const change of stockChanges.values()) {
      /*
       * Aggregate stock and the default-warehouse allocation move together.
       * The conditional update inside the ledger helper also prevents a
       * concurrent order from overselling the same units.
       */
      applyStockChangeTx(tx, {
        productId: change.productId,
        variantId: change.variantId,
        before: change.before,
        after: change.after,
        reason: `ORDER_${order.id}`,
        sourceType: "order",
        sourceId: order.id,
        actorId: userId,
      })

      tx.insert(inventoryLogs)
        .values({
          productId: change.productId,
          beforeStock: change.before,
          afterStock: change.after,
          reason: `ORDER_${order.id}`,
          createdAt: new Date(),
        })
        .run()
    }

    const cart = tx
      .select({ id: carts.id })
      .from(carts)
      .where(eq(carts.userId, userId))
      .get()

    if (cart) {
      tx.delete(cartItems).where(eq(cartItems.cartId, cart.id)).run()
    }

    const customer = tx
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, userId))
      .get()

    onOrderCreatedTx(tx, {
      orderId: order.id,
      customerName: customer?.name ?? "مشتری",
      total: finalTotal,
      itemCount: pricedLines.reduce(
        (sum, line) => sum + line.quantity,
        0
      ),
      productIds: pricedLines.map((line) => line.productId),
    })

    return { success: true as const, orderId: order.id, total: finalTotal }
    })
  } catch (error) {
    if (error instanceof CouponRedemptionError) {
      return { success: false, message: error.message }
    }

    throw error
  }
}

export async function getOrderOwnershipRepository(
  userId: number,
  orderId: number
) {
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)

  return rows[0] ?? null
}

/* ==========================================================================
   CANCELLATION
   ========================================================================== */

export type CancelOrderRepoResult =
  | { success: true; message: string }
  | { success: false; message: string }

/**
 * Cancels an owned order that has not shipped yet. Stock is restored only when
 * this order still holds a reservation, which prevents double restocking of
 * legacy orders. Online payments must have been refunded by the caller first.
 */
export function cancelCustomerOrderRepository(
  userId: number,
  orderId: number,
  options: {
    paymentRefunded: boolean
    /** Actor recorded in the status history. Defaults to the owner. */
    actorId?: number
    /** Admin id, when the cancellation was performed by an administrator. */
    adminId?: number
    note?: string
  }
): CancelOrderRepoResult {
  return db.transaction((tx) => {
    const order = tx
      .select({
        id: orders.id,
        status: orders.status,
        stockReserved: orders.stockReserved,
        total: orders.total,
      })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .get()

    if (!order) {
      return { success: false as const, message: "سفارش پیدا نشد." }
    }

    const status = (order.status ?? "pending") as string

    if (status === "canceled") {
      return { success: false as const, message: "این سفارش قبلاً لغو شده است." }
    }

    if (!["pending", "paid", "processing"].includes(status)) {
      return {
        success: false as const,
        message: "این سفارش پس از ارسال قابل لغو نیست.",
      }
    }

    const payment = tx
      .select({
        id: payments.id,
        gateway: payments.gateway,
        status: payments.status,
      })
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.id))
      .get()

    if (
      payment?.status === "success" &&
      payment.gateway !== "cod" &&
      !options.paymentRefunded
    ) {
      return {
        success: false as const,
        message: "بازگشت وجه این پرداخت انجام نشده است.",
      }
    }

    const now = new Date()

    tx.update(orders)
      .set({ status: "canceled", stockReserved: false })
      .where(eq(orders.id, orderId))
      .run()

    if (order.stockReserved) {
      restoreCancelledStock(
        tx,
        orderId,
        options.actorId ?? options.adminId ?? userId
      )
    }

    if (payment) {
      const nextStatus =
        payment.status === "success" && payment.gateway !== "cod"
          ? "refunded"
          : "canceled"

      tx.update(payments)
        .set({
          status: nextStatus,
          ...(nextStatus === "refunded" ? { refundedAt: now } : {}),
        })
        .where(eq(payments.id, payment.id))
        .run()
    }

    tx.insert(orderStatusHistory)
      .values({
        orderId,
        fromStatus: status,
        toStatus: "canceled",
        eventType: "status_change",
        changedBy: options.actorId ?? userId,
        note: options.note ?? "سفارش توسط مشتری لغو شد.",
        createdAt: now,
      })
      .run()

    if (options.adminId) {
      tx.insert(adminLogs)
        .values({
          adminId: options.adminId,
          action: "ORDER_CANCELED",
          entity: "order",
          entityId: orderId,
          description:
            options.note ??
            `سفارش #${orderId} توسط مدیر لغو شد.`,
          metadata: JSON.stringify({
            before: { status, paymentStatus: payment?.status ?? null },
            after: { status: "canceled", paymentStatus: payment ? "canceled" : null },
            amount: order.total,
          }),
          createdAt: now,
        })
        .run()
    }

    onOrderCancelledTx(tx, {
      orderId,
      actorId: options.actorId ?? options.adminId ?? userId,
      customerInitiated: !options.adminId,
      wasPaid:
        payment?.status === "success" && payment.gateway !== "cod",
    })

    notifyOrderCustomerTx(tx, {
      orderId,
      type: "order.cancelled",
      title: "سفارش شما لغو شد",
      body: `سفارش #ORD-${orderId} لغو شد و وضعیت آن در صفحه سفارش‌ها قابل مشاهده است.`,
      priority: "normal",
      dedupeKey: `customer:order:${orderId}:cancelled`,
    })

    /*
     * Close the operational fulfillment record in the same transaction so a
     * canceled order never stays in the warehouse or courier queue.
     */
    syncFulfillmentCanceledForOrderTx(
      tx,
      orderId,
      options.actorId ?? userId,
      options.note ?? "سفارش توسط مشتری لغو شد."
    )

    return {
      success: true as const,
      message: "سفارش با موفقیت لغو شد.",
    }
  })
}

/* ==========================================================================
   CUSTOMER RECEIPT CONFIRMATION
   ========================================================================== */

/**
 * Records the customer's own confirmation that the parcel was received. This
 * is deliberately separate from the administrator's `delivered` status and
 * never touches the payment record (especially for COD).
 */
export function confirmCustomerReceiptRepository(
  userId: number,
  orderId: number
): CancelOrderRepoResult {
  return db.transaction((tx) => {
    const order = tx
      .select({
        id: orders.id,
        status: orders.status,
        customerConfirmedAt: orders.customerConfirmedAt,
      })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .get()

    if (!order) {
      return { success: false as const, message: "سفارش پیدا نشد." }
    }

    if (order.status !== "delivered") {
      return {
        success: false as const,
        message: "تأیید دریافت تنها پس از ثبت تحویل سفارش ممکن است.",
      }
    }

    if (order.customerConfirmedAt) {
      return {
        success: false as const,
        message: "دریافت این سفارش قبلاً تأیید شده است.",
      }
    }

    const now = new Date()

    const updated = tx
      .update(orders)
      .set({
        customerConfirmedAt: now,
        customerConfirmedBy: userId,
      })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.userId, userId),
          eq(orders.status, "delivered"),
          sql`${orders.customerConfirmedAt} IS NULL`
        )
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "دریافت این سفارش قبلاً تأیید شده است.",
      }
    }

    tx.insert(orderStatusHistory)
      .values({
        orderId,
        fromStatus: "delivered",
        toStatus: "delivered",
        eventType: "customer_confirmation",
        changedBy: userId,
        note: "مشتری دریافت سفارش را تأیید کرد.",
        createdAt: now,
      })
      .run()

    notifyOrderCustomerTx(tx, {
      orderId,
      type: "order.receipt_confirmed",
      title: "تأیید دریافت سفارش ثبت شد",
      body: `دریافت سفارش #ORD-${orderId} توسط شما تأیید شد. اکنون می‌توانید برای محصولات این سفارش نظر ثبت کنید.`,
      priority: "normal",
      dedupeKey: `customer:order:${orderId}:receipt_confirmed`,
    })

    return {
      success: true as const,
      message: "دریافت سفارش با موفقیت تأیید شد.",
    }
  })
}

export async function getCustomerOrderForCancellationRepository(
  userId: number,
  orderId: number
) {
  const rows = await db
    .select({
      id: orders.id,
      status: orders.status,
      total: orders.total,
      paymentId: payments.id,
      paymentGateway: payments.gateway,
      paymentStatus: payments.status,
      paymentReference: payments.authority,
      paymentTransactionId: payments.transactionId,
      paymentAmount: payments.amount,
    })
    .from(orders)
    .leftJoin(payments, eq(payments.orderId, orders.id))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .orderBy(desc(payments.id))
    .limit(1)

  return rows[0] ?? null
}
