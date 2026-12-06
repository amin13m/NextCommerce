import { and, desc, eq, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  orderItems,
  orders,
  reviewHistory,
  reviews,
} from "@/db/schema"

import { recalculateProductRatingTx } from "./repository"
import type {
  CustomerReviewState,
  ReviewEligibility,
  ReviewEligibilityReason,
  ReviewMutationResult,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * A customer may review a product only when at least one of their order lines
 * for that product belongs to a delivered order. Everything is derived from
 * server-side order records; the client never supplies eligibility.
 */
function findDeliveredOrderItemTx(
  tx: DbTx,
  userId: number,
  productId: number
) {
  return tx
    .select({ id: orderItems.id })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        eq(orders.userId, userId),
        eq(orderItems.productId, productId),
        eq(orders.status, "delivered")
      )
    )
    .orderBy(desc(orderItems.id))
    .limit(1)
    .get()
}

function findPurchasedOrderItemTx(
  tx: DbTx,
  userId: number,
  productId: number
) {
  return tx
    .select({ id: orderItems.id })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        eq(orders.userId, userId),
        eq(orderItems.productId, productId),
        sql`${orders.status} <> 'canceled'`
      )
    )
    .limit(1)
    .get()
}

export async function getReviewEligibilityRepository(
  userId: number,
  productId: number
): Promise<ReviewEligibility> {
  return db.transaction((tx) => {
    const delivered = findDeliveredOrderItemTx(tx, userId, productId)

    if (delivered) {
      return {
        eligible: true,
        reason: "ok" as ReviewEligibilityReason,
        orderItemId: delivered.id,
      }
    }

    const purchased = findPurchasedOrderItemTx(tx, userId, productId)

    return {
      eligible: false,
      reason: purchased ? "not_delivered" : "not_purchased",
      orderItemId: null,
    }
  })
}

export async function getCustomerReviewRepository(
  userId: number,
  productId: number
): Promise<CustomerReviewState | null> {
  const row = await db
    .select({
      id: reviews.id,
      productId: reviews.productId,
      rating: reviews.rating,
      comment: reviews.comment,
      status: reviews.status,
      createdAt: reviews.createdAt,
      updatedAt: reviews.updatedAt,
    })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.productId, productId)))
    .limit(1)

  const review = row[0]

  if (!review) return null

  return {
    ...review,
    status: review.status as CustomerReviewState["status"],
  }
}

/**
 * Creates or updates the single active review for a customer/product pair.
 * Edits are snapshotted into review_history and return to pending moderation so
 * a changed rating can never silently keep its previous approved state.
 */
export function submitCustomerReviewRepository(
  userId: number,
  productId: number,
  rating: number,
  comment: string | null
): ReviewMutationResult {
  return db.transaction((tx) => {
    const delivered = findDeliveredOrderItemTx(tx, userId, productId)

    if (!delivered) {
      return {
        success: false as const,
        message:
          "فقط مشتریانی که این محصول را خریداری و دریافت کرده‌اند می‌توانند نظر ثبت کنند.",
      }
    }

    const existing = tx
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        status: reviews.status,
        orderItemId: reviews.orderItemId,
      })
      .from(reviews)
      .where(and(eq(reviews.userId, userId), eq(reviews.productId, productId)))
      .get()

    const now = new Date()

    if (existing) {
      tx.insert(reviewHistory)
        .values({
          reviewId: existing.id,
          userId,
          productId,
          rating: existing.rating,
          comment: existing.comment,
          status: existing.status as "pending" | "approved" | "rejected",
          changeType: "edited",
          changedBy: userId,
          createdAt: now,
        })
        .run()

      tx.update(reviews)
        .set({
          rating,
          comment,
          status: "pending",
          orderItemId: existing.orderItemId ?? delivered.id,
          moderatedBy: null,
          moderatedAt: null,
          moderationNote: null,
          updatedAt: now,
        })
        .where(eq(reviews.id, existing.id))
        .run()
    } else {
      const inserted = tx
        .insert(reviews)
        .values({
          userId,
          productId,
          orderItemId: delivered.id,
          rating,
          comment,
          status: "pending",
        })
        .returning({ id: reviews.id })
        .get()

      tx.insert(reviewHistory)
        .values({
          reviewId: inserted.id,
          userId,
          productId,
          rating,
          comment,
          status: "pending",
          changeType: "created",
          changedBy: userId,
          createdAt: now,
        })
        .run()
    }

    recalculateProductRatingTx(tx, productId)

    return {
      success: true as const,
      message: existing
        ? "نظر شما ویرایش شد و پس از بازبینی نمایش داده می‌شود."
        : "نظر شما ثبت شد و پس از بازبینی نمایش داده می‌شود.",
    }
  })
}
