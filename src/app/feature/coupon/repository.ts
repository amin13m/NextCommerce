import {
  and,
  count,
  desc,
  eq,
  gte,
  isNull,
  like,
  lte,
  or,
  sql,
  sum,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  couponUsages,
  coupons,
  orders,
  users,
} from "@/db/schema"

import type {
  CouponDetail,
  CouponListQuery,
  CouponStatusFilter,
  CouponUsageItem,
  CouponValidationResult,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/* ==========================================================================
   LIST
   ========================================================================== */

function buildConditions(query: CouponListQuery): SQL[] {
  const conditions: SQL[] = []
  const now = new Date()

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(coupons.code, term),
        like(coupons.description, term)
      ) as SQL
    )
  }

  const status: CouponStatusFilter = query.status ?? "all"

  if (status === "active") {
    conditions.push(eq(coupons.isActive, true))
    conditions.push(
      or(
        isNull(coupons.expiresAt),
        gte(coupons.expiresAt, now)
      ) as SQL
    )
  } else if (status === "inactive") {
    conditions.push(eq(coupons.isActive, false))
  } else if (status === "expired") {
    conditions.push(lte(coupons.expiresAt, now))
  }

  return conditions
}

export async function getCouponsRepository(query: CouponListQuery) {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 20
  const offset = (page - 1) * pageSize
  const conditions = buildConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: coupons.id,
        code: coupons.code,
        description: coupons.description,
        percent: coupons.percent,
        fixedAmount: coupons.fixedAmount,
        maxDiscountAmount: coupons.maxDiscountAmount,
        minOrderAmount: coupons.minOrderAmount,
        maxUsage: coupons.maxUsage,
        perUserLimit: coupons.perUserLimit,
        usedCount: coupons.usedCount,
        isActive: coupons.isActive,
        startsAt: coupons.startsAt,
        expiresAt: coupons.expiresAt,
        createdAt: coupons.createdAt,
      })
      .from(coupons)
      .where(where)
      .orderBy(desc(coupons.createdAt), desc(coupons.id))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ total: count() })
      .from(coupons)
      .where(where),
  ])

  const ids = rows.map((row) => row.id)
  const usageMap = new Map<
    number,
    { usageCount: number; uniqueUsers: number; totalDiscount: number }
  >()

  if (ids.length > 0) {
    const usageRows = await db
      .select({
        couponId: couponUsages.couponId,
        usageCount: count(),
        uniqueUsers: sql<number>`COUNT(DISTINCT ${couponUsages.userId})`,
        totalDiscount: sum(couponUsages.discountAmount),
      })
      .from(couponUsages)
      .where(
        sql`${couponUsages.couponId} IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `
        )})`
      )
      .groupBy(couponUsages.couponId)

    for (const row of usageRows) {
      usageMap.set(row.couponId, {
        usageCount: Number(row.usageCount ?? 0),
        uniqueUsers: Number(row.uniqueUsers ?? 0),
        totalDiscount: Number(row.totalDiscount ?? 0),
      })
    }
  }

  return {
    rows: rows.map((row) => {
      const usage = usageMap.get(row.id)

      return {
        ...row,
        usageCount: usage?.usageCount ?? 0,
        uniqueUsers: usage?.uniqueUsers ?? 0,
        totalDiscount: usage?.totalDiscount ?? 0,
      }
    }),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getCouponByIdRepository(id: number) {
  return db
    .select()
    .from(coupons)
    .where(eq(coupons.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getCouponByCodeRepository(code: string) {
  return db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getCouponUsagesRepository(
  couponId: number
): Promise<CouponUsageItem[]> {
  return db
    .select({
      id: couponUsages.id,
      userName: users.name,
      userEmail: users.email,
      orderId: couponUsages.orderId,
      discountAmount: couponUsages.discountAmount,
      usedAt: couponUsages.usedAt,
    })
    .from(couponUsages)
    .innerJoin(users, eq(users.id, couponUsages.userId))
    .where(eq(couponUsages.couponId, couponId))
    .orderBy(desc(couponUsages.usedAt), desc(couponUsages.id))
    .limit(100)
    .then((rows) =>
      rows.map((row) => ({
        id: row.id,
        userName: row.userName,
        userEmail: row.userEmail,
        orderId: row.orderId,
        discountAmount: Number(row.discountAmount),
        usedAt: row.usedAt,
      }))
    )
}

export async function getCouponDetailRepository(
  id: number
): Promise<CouponDetail | null> {
  const coupon = await getCouponByIdRepository(id)

  if (!coupon) return null

  const usages = await getCouponUsagesRepository(id)

  return {
    coupon: {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      percent: coupon.percent,
      fixedAmount: coupon.fixedAmount,
      maxDiscountAmount: coupon.maxDiscountAmount,
      minOrderAmount: coupon.minOrderAmount,
      maxUsage: coupon.maxUsage,
      perUserLimit: coupon.perUserLimit,
      usedCount: coupon.usedCount,
      usageCount: usages.length,
      uniqueUsers: new Set(usages.map((usage) => usage.userEmail)).size,
      totalDiscount: usages.reduce(
        (sumValue, usage) => sumValue + usage.discountAmount,
        0
      ),
      isActive: Boolean(coupon.isActive),
      startsAt: coupon.startsAt,
      expiresAt: coupon.expiresAt,
      createdAt: coupon.createdAt,
      isExpired: Boolean(
        coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()
      ),
    },
    usages,
  }
}

/* ==========================================================================
   MUTATIONS
   ========================================================================== */

export async function createCouponRepository(input: {
  code: string
  description: string | null
  percent: number
  fixedAmount: number
  maxDiscountAmount: number | null
  minOrderAmount: number
  maxUsage: number | null
  perUserLimit: number
  isActive: boolean
  startsAt: Date | null
  expiresAt: Date | null
  createdBy: number
}) {
  return db
    .insert(coupons)
    .values({
      code: input.code,
      description: input.description,
      percent: input.percent,
      fixedAmount: input.fixedAmount,
      maxDiscountAmount: input.maxDiscountAmount,
      minOrderAmount: input.minOrderAmount,
      maxUsage: input.maxUsage,
      perUserLimit: input.perUserLimit,
      isActive: input.isActive,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      createdBy: input.createdBy,
    })
    .returning({ id: coupons.id })
    .get()
}

export async function updateCouponRepository(
  id: number,
  input: {
    code: string
    description: string | null
    percent: number
    fixedAmount: number
    maxDiscountAmount: number | null
    minOrderAmount: number
    maxUsage: number | null
    perUserLimit: number
    isActive: boolean
    startsAt: Date | null
    expiresAt: Date | null
  }
) {
  return db
    .update(coupons)
    .set({
      code: input.code,
      description: input.description,
      percent: input.percent,
      fixedAmount: input.fixedAmount,
      maxDiscountAmount: input.maxDiscountAmount,
      minOrderAmount: input.minOrderAmount,
      maxUsage: input.maxUsage,
      perUserLimit: input.perUserLimit,
      isActive: input.isActive,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(coupons.id, id))
    .returning({ id: coupons.id })
    .get()
}

export async function setCouponActiveRepository(
  id: number,
  isActive: boolean
) {
  return db
    .update(coupons)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(coupons.id, id))
    .returning({ id: coupons.id, code: coupons.code })
    .get()
}

/* ==========================================================================
   CHECKOUT VALIDATION / REDEMPTION
   ========================================================================== */

function computeDiscountAmount(
  coupon: { percent: number; fixedAmount: number; maxDiscountAmount: number | null },
  subtotal: number
): number {
  let amount = 0

  if (coupon.fixedAmount > 0) {
    amount = coupon.fixedAmount
  } else {
    amount = Math.floor((subtotal * coupon.percent) / 100)
    if (coupon.maxDiscountAmount !== null) {
      amount = Math.min(amount, coupon.maxDiscountAmount)
    }
  }

  return Math.max(0, Math.min(amount, subtotal))
}

/**
 * Validates a coupon against the current cart subtotal and the customer's
 * usage history. All money values are integers (Toman).
 */
export async function validateCouponRepository(
  code: string,
  userId: number,
  subtotal: number
): Promise<CouponValidationResult> {
  const coupon = await getCouponByCodeRepository(code)

  if (!coupon) {
    return { ok: false, message: "کد تخفیف معتبر نیست." }
  }

  const now = new Date()

  if (!coupon.isActive) {
    return { ok: false, message: "این کد تخفیف غیرفعال شده است." }
  }

  if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) {
    return { ok: false, message: "این کد تخفیف هنوز فعال نشده است." }
  }

  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
    return { ok: false, message: "این کد تخفیف منقضی شده است." }
  }

  if (subtotal < coupon.minOrderAmount) {
    return {
      ok: false,
      message: `حداقل مبلغ سفارش برای این کد ${coupon.minOrderAmount.toLocaleString(
        "fa-IR"
      )} تومان است.`,
    }
  }

  if (coupon.maxUsage !== null && coupon.usedCount >= coupon.maxUsage) {
    return {
      ok: false,
      message: "ظرفیت استفاده از این کد تخفیف تکمیل شده است.",
    }
  }

  const userUsage = await db
    .select({ value: count() })
    .from(couponUsages)
    .where(
      and(
        eq(couponUsages.couponId, coupon.id),
        eq(couponUsages.userId, userId)
      )
    )
    .then((rows) => Number(rows[0]?.value ?? 0))

  if (userUsage >= coupon.perUserLimit) {
    return {
      ok: false,
      message: "شما قبلاً از این کد تخفیف استفاده کرده‌اید.",
    }
  }

  const discountAmount = computeDiscountAmount(coupon, subtotal)

  return {
    ok: true,
    couponId: coupon.id,
    code: coupon.code,
    percent: coupon.percent,
    discountAmount,
    total: Math.max(0, subtotal - discountAmount),
  }
}

/**
 * Re-validates a coupon inside the order transaction without writing. Used by
 * checkout both before the order row is created and again during redemption.
 */
export function checkCouponTx(
  tx: DbTx,
  input: { couponId: number; userId: number; subtotal: number }
):
  | { ok: true; discountAmount: number }
  | { ok: false; message: string } {
  const coupon = tx
    .select()
    .from(coupons)
    .where(eq(coupons.id, input.couponId))
    .get()

  if (!coupon) {
    return { ok: false, message: "کد تخفیف معتبر نیست." }
  }

  const now = new Date()

  if (!coupon.isActive) {
    return { ok: false, message: "این کد تخفیف غیرفعال شده است." }
  }

  if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) {
    return { ok: false, message: "این کد تخفیف هنوز فعال نشده است." }
  }

  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
    return { ok: false, message: "این کد تخفیف منقضی شده است." }
  }

  if (input.subtotal < coupon.minOrderAmount) {
    return { ok: false, message: "مبلغ سفارش برای این کد تخفیف کافی نیست." }
  }

  if (coupon.maxUsage !== null && coupon.usedCount >= coupon.maxUsage) {
    return {
      ok: false,
      message: "ظرفیت استفاده از این کد تخفیف تکمیل شده است.",
    }
  }

  const usedByUser = tx
    .select({ value: count() })
    .from(couponUsages)
    .where(
      and(
        eq(couponUsages.couponId, coupon.id),
        eq(couponUsages.userId, input.userId)
      )
    )
    .get()

  if (Number(usedByUser?.value ?? 0) >= coupon.perUserLimit) {
    return {
      ok: false,
      message: "شما قبلاً از این کد تخفیف استفاده کرده‌اید.",
    }
  }

  return {
    ok: true,
    discountAmount: computeDiscountAmount(coupon, input.subtotal),
  }
}

export function findCouponByCodeTx(tx: DbTx, code: string) {
  return (
    tx
      .select()
      .from(coupons)
      .where(eq(coupons.code, code))
      .get() ?? null
  )
}

/**
 * Re-validates and redeems a coupon inside the order transaction so two
 * concurrent orders cannot exceed `max_usage` or the per-user limit.
 */
export function redeemCouponTx(
  tx: DbTx,
  input: {
    couponId: number
    userId: number
    orderId: number
    subtotal: number
    code: string
  }
): { ok: true; discountAmount: number } | { ok: false; message: string } {
  const check = checkCouponTx(tx, {
    couponId: input.couponId,
    userId: input.userId,
    subtotal: input.subtotal,
  })

  if (!check.ok) return check

  const coupon = tx
    .select()
    .from(coupons)
    .where(eq(coupons.id, input.couponId))
    .get()

  if (!coupon) {
    return { ok: false, message: "کد تخفیف معتبر نیست." }
  }

  const now = new Date()

  tx.insert(couponUsages)
    .values({
      userId: input.userId,
      couponId: coupon.id,
      orderId: input.orderId,
      discountAmount: check.discountAmount,
      usedAt: now,
    })
    .run()

  tx.update(coupons)
    .set({
      usedCount: coupon.usedCount + 1,
      updatedAt: now,
    })
    .where(eq(coupons.id, coupon.id))
    .run()

  return { ok: true, discountAmount: check.discountAmount }
}

/** Attaches the coupon reference and discount to the order row. */
export function attachCouponToOrderTx(
  tx: DbTx,
  input: {
    orderId: number
    couponId: number
    code: string
    subtotal: number
    discountAmount: number
  }
) {
  tx.update(orders)
    .set({
      subtotal: input.subtotal,
      discountTotal: input.discountAmount,
      couponId: input.couponId,
      couponCode: input.code,
      total: Math.max(0, input.subtotal - input.discountAmount),
    })
    .where(eq(orders.id, input.orderId))
    .run()
}
