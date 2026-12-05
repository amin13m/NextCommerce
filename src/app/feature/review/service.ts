import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  deleteReviewRepository,
  getApprovedReviewsRepository,
  getReviewByIdRepository,
  getReviewsRepository,
  getReviewStatsRepository,
  updateReviewStatusRepository,
} from "./repository"
import type {
  AdminReviewListResult,
  ProductReviewDisplay,
  ReviewListQuery,
  ReviewMutationResult,
  ReviewStats,
  ReviewStatus,
} from "./types"

export async function getAdminReviews(
  query: ReviewListQuery
): Promise<AdminReviewListResult> {
  const { rows, total, page, pageSize, pendingCount } =
    await getReviewsRepository(query)

  return {
    items: rows.map((row) => ({
      ...row,
      rating: Number(row.rating),
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
    pendingCount,
  }
}

export async function getAdminReviewStats(): Promise<ReviewStats> {
  return getReviewStatsRepository()
}

export async function moderateReviewService(
  id: number,
  status: ReviewStatus,
  moderationNote: string | null,
  adminId: number
): Promise<ReviewMutationResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "شناسه نظر معتبر نیست." }
  }

  if (!["pending", "approved", "rejected"].includes(status)) {
    return { success: false, message: "وضعیت انتخاب‌شده معتبر نیست." }
  }

  const existing = await getReviewByIdRepository(id)

  if (!existing) {
    return { success: false, message: "نظر پیدا نشد." }
  }

  const updated = await updateReviewStatusRepository(
    id,
    status,
    adminId,
    moderationNote
  )

  if (!updated) {
    return { success: false, message: "نظر پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: `REVIEW_${status.toUpperCase()}`,
      entity: "review",
      entityId: id,
      description: `نظر #${id} برای محصول #${existing.productId} به وضعیت ${status} تغییر کرد.`,
      metadata: JSON.stringify({
        before: { status: existing.status },
        after: { status, moderationNote },
      }),
    })
    .run()

  return {
    success: true,
    message:
      status === "approved"
        ? "نظر تأیید شد."
        : status === "rejected"
          ? "نظر رد شد."
          : "نظر به حالت در انتظار بازگردانده شد.",
  }
}

export async function deleteReviewService(
  id: number,
  adminId: number
): Promise<ReviewMutationResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "شناسه نظر معتبر نیست." }
  }

  const existing = await getReviewByIdRepository(id)

  if (!existing) {
    return { success: false, message: "نظر پیدا نشد." }
  }

  await deleteReviewRepository(id)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "REVIEW_DELETED",
      entity: "review",
      entityId: id,
      description: `نظر #${id} برای محصول #${existing.productId} حذف شد.`,
      metadata: JSON.stringify({ before: existing }),
    })
    .run()

  return { success: true, message: "نظر حذف شد." }
}

export async function getApprovedProductReviews(
  productId: number,
  limit = 20
): Promise<ProductReviewDisplay[]> {
  return getApprovedReviewsRepository(productId, limit)
}
