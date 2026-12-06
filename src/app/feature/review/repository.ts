import {
  and,
  count,
  desc,
  eq,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  products,
  reviewHistory,
  reviews,
  users,
} from "@/db/schema"

import type {
  AdminReviewListItem,
  ProductReviewDisplay,
  ReviewListQuery,
  ReviewStats,
  ReviewStatus,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

function buildConditions(query: ReviewListQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.status && query.status !== "all") {
    conditions.push(eq(reviews.status, query.status))
  }

  if (query.productId) {
    conditions.push(eq(reviews.productId, query.productId))
  }

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    const nameMatch = sql`EXISTS (
      SELECT 1 FROM users u WHERE u.id = ${reviews.userId}
      AND (u.name LIKE ${term} OR u.email LIKE ${term})
    )`
    const productMatch = sql`EXISTS (
      SELECT 1 FROM products p WHERE p.id = ${reviews.productId}
      AND p.name LIKE ${term}
    )`

    conditions.push(
      or(like(reviews.comment, term), nameMatch, productMatch) as SQL
    )
  }

  return conditions
}

export async function getReviewsRepository(query: ReviewListQuery) {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = 20
  const conditions = buildConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals, statusTotals] = await Promise.all([
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        status: reviews.status,
        createdAt: reviews.createdAt,
        moderatedAt: reviews.moderatedAt,
        moderationNote: reviews.moderationNote,
        productId: reviews.productId,
        productName: products.name,
        productSlug: products.slug,
        userId: reviews.userId,
        userName: users.name,
        userEmail: users.email,
        moderatorName: sql<string | null>`(
          SELECT m.name FROM users m WHERE m.id = ${reviews.moderatedBy}
        )`,
      })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.userId))
      .innerJoin(products, eq(products.id, reviews.productId))
      .where(where)
      .orderBy(desc(reviews.createdAt), desc(reviews.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(reviews).where(where),
    db
      .select({ status: reviews.status, total: count() })
      .from(reviews)
      .groupBy(reviews.status),
  ])

  const statusMap = new Map(
    statusTotals.map((row) => [row.status, Number(row.total)])
  )

  return {
    rows: rows.map((row) => ({
      ...row,
      status: row.status as ReviewStatus,
      rating: Number(row.rating),
    })),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
    pendingCount: statusMap.get("pending") ?? 0,
  }
}

export async function getReviewStatsRepository(): Promise<ReviewStats> {
  const rows = await db
    .select({
      status: reviews.status,
      total: count(),
      average: sql<number>`COALESCE(AVG(${reviews.rating}), 0)`,
    })
    .from(reviews)
    .groupBy(reviews.status)

  let total = 0
  let pending = 0
  let approved = 0
  let rejected = 0
  let average = 0
  let approvedForAverage = 0

  for (const row of rows) {
    const value = Number(row.total)

    total += value

    if (row.status === "pending") pending = value
    else if (row.status === "approved") {
      approved = value
      average = Number(row.average)
      approvedForAverage = value
    } else if (row.status === "rejected") rejected = value
  }

  return {
    total,
    pending,
    approved,
    rejected,
    averageRating:
      approvedForAverage > 0 ? Math.round(average * 10) / 10 : 0,
  }
}

export async function getReviewByIdRepository(id: number) {
  const rows = await db
    .select({
      id: reviews.id,
      productId: reviews.productId,
      status: reviews.status,
    })
    .from(reviews)
    .where(eq(reviews.id, id))
    .limit(1)

  return rows[0] ?? null
}

/**
 * Recomputes the cached product rating from the latest approved review of each
 * customer. Pending, rejected and deleted reviews are excluded, and a customer
 * can never contribute more than one rating even if legacy rows exist. The
 * stored value uses one decimal place scaled by 10 (`45` renders as `4.5`).
 */
export function recalculateProductRatingTx(tx: DbTx, productId: number) {
  const latestApproved = sql`${reviews.id} = (
    SELECT r2.id
    FROM reviews r2
    WHERE r2.product_id = ${reviews.productId}
      AND r2.user_id = ${reviews.userId}
      AND r2.status = 'approved'
    ORDER BY r2.updated_at DESC, r2.id DESC
    LIMIT 1
  )`

  const aggregate = tx
    .select({
      total: count(),
      average: sql<number>`COALESCE(AVG(${reviews.rating}), 0)`,
    })
    .from(reviews)
    .where(
      and(
        eq(reviews.productId, productId),
        eq(reviews.status, "approved"),
        latestApproved
      )
    )
    .get()

  const total = Number(aggregate?.total ?? 0)
  const average = Number(aggregate?.average ?? 0)

  tx.update(products)
    .set({
      rating: total > 0 ? Math.round(average * 10) : 0,
      ratingCount: total,
      updatedAt: new Date(),
    })
    .where(eq(products.id, productId))
    .run()
}

export async function updateReviewStatusRepository(
  id: number,
  status: ReviewStatus,
  moderatorId: number,
  moderationNote: string | null
): Promise<AdminReviewListItem | null> {
  return db.transaction((tx) => {
    const before = tx
      .select({
        userId: reviews.userId,
        rating: reviews.rating,
        comment: reviews.comment,
        status: reviews.status,
      })
      .from(reviews)
      .where(eq(reviews.id, id))
      .get()

    if (!before) return null

    const updated = tx
      .update(reviews)
      .set({
        status,
        moderatedBy: moderatorId,
        moderatedAt: new Date(),
        moderationNote,
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, id))
      .returning({ id: reviews.id, productId: reviews.productId })
      .get()

    if (!updated) return null

    tx.insert(reviewHistory)
      .values({
        reviewId: id,
        userId: before.userId,
        productId: updated.productId,
        rating: before.rating,
        comment: before.comment,
        status: before.status as ReviewStatus,
        changeType: "moderated",
        changedBy: moderatorId,
        createdAt: new Date(),
      })
      .run()

    recalculateProductRatingTx(tx, updated.productId)

    const row = tx
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        status: reviews.status,
        createdAt: reviews.createdAt,
        moderatedAt: reviews.moderatedAt,
        moderationNote: reviews.moderationNote,
        productId: reviews.productId,
        productName: products.name,
        productSlug: products.slug,
        userId: reviews.userId,
        userName: users.name,
        userEmail: users.email,
        moderatorName: sql<string | null>`(
          SELECT m.name FROM users m WHERE m.id = ${reviews.moderatedBy}
        )`,
      })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.userId))
      .innerJoin(products, eq(products.id, reviews.productId))
      .where(eq(reviews.id, id))
      .get()

    return row
      ? { ...row, status: row.status as ReviewStatus }
      : null
  })
}

export async function deleteReviewRepository(id: number) {
  return db.transaction((tx) => {
    const existing = tx
      .select({
        userId: reviews.userId,
        productId: reviews.productId,
        rating: reviews.rating,
        comment: reviews.comment,
        status: reviews.status,
      })
      .from(reviews)
      .where(eq(reviews.id, id))
      .get()

    if (!existing) return null

    tx.insert(reviewHistory)
      .values({
        reviewId: id,
        userId: existing.userId,
        productId: existing.productId,
        rating: existing.rating,
        comment: existing.comment,
        status: existing.status as ReviewStatus,
        changeType: "deleted",
        changedBy: null,
        createdAt: new Date(),
      })
      .run()

    const deleted = tx
      .delete(reviews)
      .where(eq(reviews.id, id))
      .returning({ id: reviews.id, productId: reviews.productId })
      .get()

    if (!deleted) return null

    recalculateProductRatingTx(tx, deleted.productId)

    return deleted
  })
}

export async function getApprovedReviewsRepository(
  productId: number,
  limit = 20
): Promise<ProductReviewDisplay[]> {
  return db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      userName: users.name,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(
      and(eq(reviews.productId, productId), eq(reviews.status, "approved"))
    )
    .orderBy(desc(reviews.createdAt), desc(reviews.id))
    .limit(limit)
}
