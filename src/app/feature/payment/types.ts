import type { InferSelectModel } from "drizzle-orm"

import { paymentEvents, payments } from "@/db/schema"

export type PaymentRecord = InferSelectModel<typeof payments>
export type PaymentEventRecord = InferSelectModel<typeof paymentEvents>

export type PaymentStatus = NonNullable<PaymentRecord["status"]>

export const PAYMENT_STATUSES = [
  "pending",
  "success",
  "failed",
  "canceled",
  "expired",
  "refunded",
] as const

export type PaymentScenario =
  | "success"
  | "insufficient_balance"
  | "rejected"
  | "canceled"
  | "expired"
  | "provider_error"

export const PAYMENT_SCENARIOS: Array<{
  value: PaymentScenario
  label: string
  description: string
  tone: "success" | "danger" | "warning"
}> = [
  {
    value: "success",
    label: "پرداخت موفق",
    description: "تراکنش با موفقیت تأیید می‌شود.",
    tone: "success",
  },
  {
    value: "insufficient_balance",
    label: "موجودی کافی نیست",
    description: "شبیه‌سازی خطای موجودی ناکافی حساب.",
    tone: "danger",
  },
  {
    value: "rejected",
    label: "تراکنش رد شد",
    description: "شبیه‌سازی رد تراکنش توسط بانک.",
    tone: "danger",
  },
  {
    value: "canceled",
    label: "انصراف از پرداخت",
    description: "کاربر از ادامه پرداخت منصرف می‌شود.",
    tone: "warning",
  },
  {
    value: "expired",
    label: "انقضای نشست",
    description: "شبیه‌سازی منقضی‌شدن نشست پرداخت.",
    tone: "warning",
  },
  {
    value: "provider_error",
    label: "خطای درگاه",
    description: "شبیه‌سازی اختلال موقت درگاه پرداخت.",
    tone: "danger",
  },
]

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "در انتظار پرداخت",
    className: "bg-warning-soft text-warning-strong",
  },
  success: {
    label: "پرداخت موفق",
    className: "bg-success-soft text-success-strong",
  },
  failed: {
    label: "پرداخت ناموفق",
    className: "bg-danger-soft text-danger-strong",
  },
  canceled: {
    label: "لغو شده",
    className: "bg-muted text-muted-foreground",
  },
  expired: {
    label: "منقضی شده",
    className: "bg-warning-soft text-warning-strong",
  },
  refunded: {
    label: "بازگشت داده شده",
    className: "bg-info-soft text-info-strong",
  },
}

export type MockPaymentView = {
  reference: string
  amount: number
  orderId: number
  orderNumber: string
  status: PaymentStatus
  merchantName: string
  description: string
  expiresAt: Date | null
  isExpired: boolean
}

export type PaymentResultView = MockPaymentView & {
  transactionId: string | null
  responseCode: string | null
  message: string | null
}

export type PaymentCallbackResult = {
  ok: boolean
  status: PaymentStatus | "not_found" | "invalid"
  orderId?: number
  message: string
  duplicate?: boolean
}

export type AdminPaymentQuery = {
  search?: string
  status?: PaymentStatus | "all"
  provider?: string
  page?: number
  pageSize?: number
}

export type AdminPaymentListItem = {
  id: number
  orderId: number
  amount: number
  gateway: string
  status: PaymentStatus
  authority: string | null
  transactionId: string | null
  createdAt: Date | null
  customerName: string
  customerEmail: string
}

export type AdminPaymentListResult = {
  items: AdminPaymentListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  providers: string[]
}

export type AdminPaymentDetail = AdminPaymentListItem & {
  orderStatus: string
  orderTotal: number
  customerId: number
  responseCode: string | null
  metadata: string | null
  expiresAt: Date | null
  verifiedAt: Date | null
  refundedAt: Date | null
  collectedAt: Date | null
  collectedByName: string | null
  events: Array<{
    id: number
    type: string
    message: string | null
    responseCode: string | null
    metadata: string | null
    createdAt: Date | null
  }>
}

export type PaymentActionState = {
  success: boolean
  message?: string
}
