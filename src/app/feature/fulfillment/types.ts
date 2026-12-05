export const FULFILLMENT_STATUSES = [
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
  "delivered",
  "failed_delivery",
  "exception",
  "canceled",
] as const

export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number]

export const FULFILLMENT_STATUS_META: Record<
  FulfillmentStatus,
  { label: string; badge: string; dot: string }
> = {
  pending_review: {
    label: "در انتظار بررسی",
    badge: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  assigned: {
    label: "تخصیص داده شده",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  picking: {
    label: "در حال برداشت",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  picked: {
    label: "برداشت شده",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  packing: {
    label: "در حال بسته‌بندی",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  packed: {
    label: "بسته‌بندی شده",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  ready_for_dispatch: {
    label: "آماده ارسال",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  courier_assigned: {
    label: "پیک تخصیص‌یافته",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  picked_up: {
    label: "تحویل به پیک",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  out_for_delivery: {
    label: "در مسیر تحویل",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  delivered: {
    label: "تحویل شده",
    badge: "bg-success-soft text-success-strong",
    dot: "bg-success",
  },
  failed_delivery: {
    label: "تحویل ناموفق",
    badge: "bg-danger-soft text-danger-strong",
    dot: "bg-danger",
  },
  exception: {
    label: "استثنا / نیازمند بررسی",
    badge: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  canceled: {
    label: "لغو شده",
    badge: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
}

/**
 * Warehouse-side transitions. `canceled` is only written by the order
 * cancellation flow so a cancellation always goes through payment/stock rules.
 */
export const FULFILLMENT_TRANSITIONS: Record<
  FulfillmentStatus,
  FulfillmentStatus[]
> = {
  pending_review: ["assigned", "exception"],
  assigned: ["picking", "pending_review", "exception"],
  picking: ["picked", "exception"],
  picked: ["packing", "exception"],
  packing: ["packed", "exception"],
  packed: ["ready_for_dispatch", "exception"],
  ready_for_dispatch: ["courier_assigned", "exception"],
  courier_assigned: ["picked_up", "failed_delivery", "exception"],
  picked_up: ["out_for_delivery", "delivered", "failed_delivery", "exception"],
  out_for_delivery: ["delivered", "failed_delivery", "exception"],
  delivered: [],
  failed_delivery: ["exception"],
  exception: ["assigned", "pending_review"],
  canceled: [],
}

export const COURIER_ALLOWED_TRANSITIONS: Record<
  FulfillmentStatus,
  FulfillmentStatus[]
> = {
  pending_review: [],
  assigned: [],
  picking: [],
  picked: [],
  packing: [],
  packed: [],
  ready_for_dispatch: [],
  courier_assigned: ["picked_up", "failed_delivery"],
  picked_up: ["out_for_delivery", "delivered", "failed_delivery"],
  out_for_delivery: ["delivered", "failed_delivery"],
  delivered: [],
  failed_delivery: [],
  exception: [],
  canceled: [],
}

export function canTransitionFulfillment(
  from: FulfillmentStatus,
  to: FulfillmentStatus
): boolean {
  return FULFILLMENT_TRANSITIONS[from].includes(to)
}

export function canCourierTransition(
  from: FulfillmentStatus,
  to: FulfillmentStatus
): boolean {
  return COURIER_ALLOWED_TRANSITIONS[from].includes(to)
}

export interface FulfillmentListQuery {
  status?: FulfillmentStatus | "all" | "open"
  search?: string
  page?: number
  pageSize?: number
}

export interface FulfillmentListItem {
  id: number
  orderId: number
  status: FulfillmentStatus
  warehouseName: string | null
  assignedUserName: string | null
  courierName: string | null
  customerName: string
  city: string | null
  itemCount: number
  total: number
  failureReason: string | null
  createdAt: Date | null
  updatedAt: Date | null
}

export interface FulfillmentHistoryItem {
  id: number
  eventType: string
  fromStatus: FulfillmentStatus | null
  toStatus: FulfillmentStatus | null
  actorName: string | null
  note: string | null
  createdAt: Date | null
}

export interface FulfillmentItem {
  id: number
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  variantLabel: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface FulfillmentDetail {
  id: number
  orderId: number
  status: FulfillmentStatus
  warehouseId: number | null
  warehouseName: string | null
  assignedUserId: number | null
  assignedUserName: string | null
  courierId: number | null
  courierName: string | null
  courierPhone: string | null
  trackingCode: string | null
  failureReason: string | null
  exceptionNote: string | null
  proofOfDelivery: string | null
  notes: string | null
  customerName: string
  customerEmail: string
  customerPhone: string | null
  address: {
    city: string
    street: string
    postalCode: string
  } | null
  total: number
  paymentMethod: "cod" | "online"
  orderStatus: string
  itemCount: number
  items: FulfillmentItem[]
  history: FulfillmentHistoryItem[]
  allowedTransitions: FulfillmentStatus[]
  createdAt: Date | null
  updatedAt: Date | null
  deliveredAt: Date | null
}

export interface CourierShipmentListItem {
  id: number
  orderId: number
  status: FulfillmentStatus
  customerName: string
  customerPhone: string | null
  city: string | null
  itemCount: number
  trackingCode: string | null
  failureReason: string | null
  updatedAt: Date | null
}

export interface CourierShipmentDetail {
  id: number
  orderId: number
  status: FulfillmentStatus
  customerName: string
  customerPhone: string | null
  address: {
    city: string
    street: string
    postalCode: string
  } | null
  items: Array<{
    id: number
    productName: string
    variantLabel: string | null
    quantity: number
  }>
  notes: string | null
  failureReason: string | null
  proofOfDelivery: string | null
  trackingCode: string | null
  allowedTransitions: FulfillmentStatus[]
  history: FulfillmentHistoryItem[]
}

export interface FulfillmentMutationResult {
  success: boolean
  message: string
  fulfillmentId?: number
}

export interface FulfillmentAssignmentInput {
  fulfillmentId: number
  warehouseId?: number | null
  assignedUserId?: number | null
  courierId?: number | null
  courierName?: string | null
  courierPhone?: string | null
  trackingCode?: string | null
  note?: string | null
}

export interface FulfillmentTransitionInput {
  fulfillmentId: number
  status: FulfillmentStatus
  note?: string | null
  failureReason?: string | null
  exceptionNote?: string | null
  proofOfDelivery?: string | null
  trackingCode?: string | null
}
