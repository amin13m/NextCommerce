export type CouponStatusFilter = "all" | "active" | "inactive" | "expired"

export interface CouponListQuery {
  search?: string
  status?: CouponStatusFilter
  page?: number
  pageSize?: number
}

export interface AdminCouponListItem {
  id: number
  code: string
  description: string | null
  percent: number
  fixedAmount: number
  maxDiscountAmount: number | null
  minOrderAmount: number
  maxUsage: number | null
  perUserLimit: number
  usedCount: number
  usageCount: number
  uniqueUsers: number
  totalDiscount: number
  isActive: boolean
  startsAt: Date | null
  expiresAt: Date | null
  createdAt: Date | null
  isExpired: boolean
}

export interface AdminCouponListResult {
  items: AdminCouponListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface CouponUsageItem {
  id: number
  userName: string
  userEmail: string
  orderId: number | null
  discountAmount: number
  usedAt: Date | null
}

export interface CouponDetail {
  coupon: AdminCouponListItem
  usages: CouponUsageItem[]
}

export interface CouponInput {
  id?: number
  code: string
  description?: string | null
  percent?: number
  fixedAmount?: number
  maxDiscountAmount?: number | null
  minOrderAmount?: number
  maxUsage?: number | null
  perUserLimit?: number
  isActive?: boolean
  startsAt?: Date | null
  expiresAt?: Date | null
}

export type CouponMutationResult =
  | { success: true; message: string; couponId?: number }
  | { success: false; message: string }

export type CouponValidationResult =
  | {
      ok: true
      couponId: number
      code: string
      percent: number
      discountAmount: number
      total: number
    }
  | { ok: false; message: string }
