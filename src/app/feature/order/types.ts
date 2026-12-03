import type { InferSelectModel } from "drizzle-orm"

import { orders, payments } from "@/db/schema"

export type Order = InferSelectModel<typeof orders>
export type Payment = InferSelectModel<typeof payments>

export type OrderStatus = NonNullable<Order["status"]>

export const ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "canceled",
] as const

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badge: string; dot: string }
> = {
  pending: {
    label: "در انتظار پرداخت",
    badge: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  paid: {
    label: "پرداخت شده",
    badge: "bg-success-soft text-success-strong",
    dot: "bg-success",
  },
  processing: {
    label: "در حال پردازش",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  shipped: {
    label: "ارسال شده",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  delivered: {
    label: "تحویل شده",
    badge: "bg-success-soft text-success-strong",
    dot: "bg-success",
  },
  canceled: {
    label: "لغو شده",
    badge: "bg-danger-soft text-danger-strong",
    dot: "bg-danger",
  },
}

/**
 * The order lifecycle is linear. `paid` is written by the online payment
 * finalizer only; administrators can move an order into processing directly
 * for COD orders. Delivered and canceled are terminal states. Receipt
 * confirmation is a separate event and never changes the order status.
 */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "canceled"],
  paid: ["processing", "canceled"],
  processing: ["shipped", "canceled"],
  shipped: ["delivered"],
  delivered: [],
  canceled: [],
}

export type OrderPaymentMethod = NonNullable<Order["paymentMethod"]>

/**
 * A COD order is confirmed by an administrator (pending -> processing).
 * An unpaid online order must first be completed through the gateway, so an
 * administrator can only cancel it from the pending state.
 */
export function getAllowedOrderTransitions(
  status: OrderStatus,
  paymentMethod: OrderPaymentMethod
): OrderStatus[] {
  if (status === "pending" && paymentMethod === "online") {
    return ["canceled"]
  }

  return ORDER_STATUS_TRANSITIONS[status]
}

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus,
  paymentMethod: OrderPaymentMethod = "cod"
): boolean {
  return getAllowedOrderTransitions(from, paymentMethod).includes(to)
}

export type OrderListFilter =
  | "all"
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "customer_confirmed"
  | "canceled"
  | "cod_awaiting_payment"
  | "cod_collected"
  | "online_awaiting_verification"

export interface OrderListQuery {
  search?: string
  status?: OrderStatus | "all"
  filter?: OrderListFilter
  page?: number
  pageSize?: number
}

export interface OrderStatusHistoryEntry {
  id: number
  fromStatus: OrderStatus | null
  toStatus: OrderStatus
  eventType: "status_change" | "customer_confirmation"
  note: string | null
  changedByName: string | null
  createdAt: Date | null
}

export interface AdminOrderListItem {
  id: number
  total: number
  status: OrderStatus
  paymentMethod: OrderPaymentMethod
  paymentStatus: Payment["status"] | null
  paymentCollectedAt: Date | null
  customerConfirmedAt: Date | null
  createdAt: Date | null
  customerName: string
  customerEmail: string
  itemCount: number
}

export interface AdminOrderItem {
  id: number
  productId: number
  productName: string
  productSku: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface AdminOrderDetail extends AdminOrderListItem {
  customerId: number
  customerPhone: string | null
  address: {
    city: string
    street: string
    postalCode: string
  } | null
  items: AdminOrderItem[]
  payments: Array<{
    id: number
    amount: number
    gateway: string
    status: Payment["status"]
    authority: string | null
    collectedAt: Date | null
    collectedByName: string | null
  }>
  statusHistory: OrderStatusHistoryEntry[]
  auditTrail: Array<{
    id: number
    action: string
    description: string | null
    adminName: string | null
    createdAt: Date | null
  }>
  customerConfirmedByName: string | null
  codPayment: {
    id: number
    amount: number
    status: Payment["status"]
    collectedAt: Date | null
    collectedByName: string | null
  } | null
  allowedTransitions: OrderStatus[]
}

export interface OrderListResult {
  items: AdminOrderListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

/* ==========================================================================
   CUSTOMER
   ========================================================================== */

export interface CustomerOrderListItem {
  id: number
  total: number
  status: OrderStatus
  paymentStatus: Payment["status"] | null
  createdAt: Date | null
  itemCount: number
}

export interface CustomerOrderItem {
  id: number
  productId: number
  productName: string
  productSlug: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface CustomerOrderDetail extends CustomerOrderListItem {
  address: {
    city: string
    street: string
    postalCode: string
  } | null
  items: CustomerOrderItem[]
  paymentMethod: OrderPaymentMethod
  paymentGateway: string | null
  paymentReference: string | null
  paymentTransactionId: string | null
  paymentCollectedAt: Date | null
  customerConfirmedAt: Date | null
  customerConfirmedByName: string | null
  canPayOnline: boolean
  canCancel: boolean
  canConfirmReceipt: boolean
  history: OrderStatusHistoryEntry[]
}

export interface CustomerOrderListResult {
  items: CustomerOrderListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface CustomerOrderStats {
  orderCount: number
  totalSpent: number
  statusCounts: Record<OrderStatus, number>
}

export interface CustomerOrderQuery {
  search?: string
  status?: OrderStatus | "all"
  page?: number
  pageSize?: number
}

export type PlaceOrderResult =
  | { success: true; orderId: number; redirectTo?: string }
  | {
      success: false
      message: string
      redirectTo?: string
      missingFields?: string[]
    }
