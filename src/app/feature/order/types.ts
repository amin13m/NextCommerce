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
 * The order lifecycle is linear. Cancellation is only possible before the
 * parcel leaves the warehouse. Delivered and canceled are terminal states.
 */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "canceled"],
  paid: ["processing", "canceled"],
  processing: ["shipped", "canceled"],
  shipped: ["delivered"],
  delivered: [],
  canceled: [],
}

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to)
}

export interface OrderListQuery {
  search?: string
  status?: OrderStatus | "all"
  page?: number
  pageSize?: number
}

export interface AdminOrderListItem {
  id: number
  total: number
  status: OrderStatus
  paymentStatus: Payment["status"] | null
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
  }>
  history: Array<{
    id: number
    action: string
    description: string | null
    adminName: string | null
    createdAt: Date | null
  }>
  allowedTransitions: OrderStatus[]
}

export interface OrderListResult {
  items: AdminOrderListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}
