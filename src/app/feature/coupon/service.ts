import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  createCouponRepository,
  getCouponByCodeRepository,
  getCouponDetailRepository,
  getCouponsRepository,
  setCouponActiveRepository,
  updateCouponRepository,
  validateCouponRepository,
} from "./repository"
import { couponInputSchema } from "./schema"
import type {
  AdminCouponListResult,
  CouponDetail,
  CouponListQuery,
  CouponMutationResult,
  CouponValidationResult,
} from "./types"

/* ==========================================================================
   LIST / DETAIL
   ========================================================================== */

export async function getAdminCoupons(
  query: CouponListQuery
): Promise<AdminCouponListResult> {
  const { rows, total, page, pageSize } = await getCouponsRepository(query)

  return {
    items: rows.map((row) => ({
      id: row.id,
      code: row.code,
      description: row.description,
      percent: Number(row.percent),
      fixedAmount: Number(row.fixedAmount ?? 0),
      maxDiscountAmount:
        row.maxDiscountAmount === null ? null : Number(row.maxDiscountAmount),
      minOrderAmount: Number(row.minOrderAmount),
      maxUsage: row.maxUsage === null ? null : Number(row.maxUsage),
      perUserLimit: Number(row.perUserLimit),
      usedCount: Number(row.usedCount),
      usageCount: Number(row.usageCount),
      uniqueUsers: Number(row.uniqueUsers),
      totalDiscount: Number(row.totalDiscount),
      isActive: Boolean(row.isActive),
      startsAt: row.startsAt ?? null,
      expiresAt: row.expiresAt ?? null,
      createdAt: row.createdAt ?? null,
      isExpired: Boolean(
        row.expiresAt && row.expiresAt.getTime() < Date.now()
      ),
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getAdminCouponDetail(
  id: number
): Promise<CouponDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null
  return getCouponDetailRepository(id)
}

/* ==========================================================================
   CREATE / UPDATE
   ========================================================================== */

function normalizeInput(input: unknown) {
  const parsed = couponInputSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false as const,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات کد تخفیف معتبر نیست.",
    }
  }

  const data = parsed.data

  if (
    data.startsAt &&
    data.expiresAt &&
    data.expiresAt.getTime() <= data.startsAt.getTime()
  ) {
    return {
      success: false as const,
      message: "تاریخ پایان باید بعد از تاریخ شروع باشد.",
    }
  }

  return {
    success: true as const,
    data: {
      code: data.code.toUpperCase(),
      description: data.description ?? null,
      percent: data.percent,
      fixedAmount: data.fixedAmount,
      maxDiscountAmount: data.maxDiscountAmount,
      minOrderAmount: data.minOrderAmount,
      maxUsage: data.maxUsage,
      perUserLimit: data.perUserLimit,
      isActive: data.isActive ?? true,
      startsAt: data.startsAt ?? null,
      expiresAt: data.expiresAt ?? null,
    },
  }
}

export async function createCouponService(
  input: unknown,
  adminId: number
): Promise<CouponMutationResult> {
  const normalized = normalizeInput(input)

  if (!normalized.success) {
    return { success: false, message: normalized.message }
  }

  const existing = await getCouponByCodeRepository(normalized.data.code)

  if (existing) {
    return { success: false, message: "کد تخفیف تکراری است." }
  }

  const created = await createCouponRepository({
    ...normalized.data,
    createdBy: adminId,
  })

  db.insert(adminLogs)
    .values({
      adminId,
      action: "COUPON_CREATED",
      entity: "coupon",
      entityId: created.id,
      description: `کد تخفیف «${normalized.data.code}» ایجاد شد.`,
      metadata: JSON.stringify({ after: normalized.data }),
    })
    .run()

  return {
    success: true,
    message: "کد تخفیف ایجاد شد.",
    couponId: created.id,
  }
}

export async function updateCouponService(
  input: unknown,
  adminId: number
): Promise<CouponMutationResult> {
  const normalized = normalizeInput(input)

  if (!normalized.success) {
    return { success: false, message: normalized.message }
  }

  const parsed = couponInputSchema.safeParse(input)

  if (!parsed.success || !parsed.data.id) {
    return { success: false, message: "شناسه کد تخفیف معتبر نیست." }
  }

  const id = parsed.data.id
  const previous = await getCouponDetailRepository(id)

  if (!previous) {
    return { success: false, message: "کد تخفیف پیدا نشد." }
  }

  const duplicate = await getCouponByCodeRepository(normalized.data.code)

  if (duplicate && duplicate.id !== id) {
    return { success: false, message: "کد تخفیف تکراری است." }
  }

  await updateCouponRepository(id, normalized.data)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "COUPON_UPDATED",
      entity: "coupon",
      entityId: id,
      description: `کد تخفیف «${normalized.data.code}» ویرایش شد.`,
      metadata: JSON.stringify({
        before: previous.coupon,
        after: normalized.data,
      }),
    })
    .run()

  return { success: true, message: "کد تخفیف ویرایش شد.", couponId: id }
}

export async function setCouponActiveService(
  id: number,
  isActive: boolean,
  adminId: number
): Promise<CouponMutationResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "شناسه کد تخفیف معتبر نیست." }
  }

  const updated = await setCouponActiveRepository(id, isActive)

  if (!updated) {
    return { success: false, message: "کد تخفیف پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: isActive ? "COUPON_ACTIVATED" : "COUPON_DEACTIVATED",
      entity: "coupon",
      entityId: id,
      description: `کد تخفیف «${updated.code}» ${
        isActive ? "فعال" : "غیرفعال"
      } شد.`,
      metadata: JSON.stringify({ after: { isActive } }),
    })
    .run()

  return {
    success: true,
    message: isActive
      ? "کد تخفیف فعال شد."
      : "کد تخفیف غیرفعال شد.",
  }
}

/* ==========================================================================
   STOREFRONT VALIDATION
   ========================================================================== */

export async function validateCouponForCheckout(
  code: string,
  userId: number,
  subtotal: number
): Promise<CouponValidationResult> {
  const trimmed = code.trim().toUpperCase()

  if (!trimmed) {
    return { ok: false, message: "کد تخفیف را وارد کنید." }
  }

  return validateCouponRepository(trimmed, userId, subtotal)
}
