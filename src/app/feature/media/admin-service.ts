import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  getMediaByIdRepository,
  getMediaCountsRepository,
  getMediaLibraryRepository,
  getMediaUsageRepository,
  getOrphanMediaRepository,
} from "./admin-repository"
import type {
  AdminMediaListItem,
  MediaLibraryQuery,
  MediaLibraryResult,
  MediaMutationResult,
  MediaUsage,
} from "./admin-types"
import { deleteMedia } from "./repository"
import { uploadMedia } from "./service"
import { deleteImageFromStorage } from "./storage"
import type { NewMedia } from "./types"

const ALLOWED_MEDIA_TYPES: Array<NonNullable<NewMedia["mediaType"]>> = [
  "product_image",
  "category_image",
  "brand_logo",
  "profile_image",
  "banner_image",
  "hero_image",
  "payment_proof",
  "review_image",
]

export async function getMediaLibrary(
  query: MediaLibraryQuery
): Promise<MediaLibraryResult> {
  const [{ rows, total, page, pageSize }, counts] = await Promise.all([
    getMediaLibraryRepository(query),
    getMediaCountsRepository(),
  ])

  return {
    items: rows.map((row) => ({
      ...row,
      mediaType: row.mediaType as AdminMediaListItem["mediaType"],
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
    counts,
  }
}

export async function getMediaUsage(
  mediaId: number
): Promise<MediaUsage[]> {
  if (!Number.isInteger(mediaId) || mediaId <= 0) return []
  return getMediaUsageRepository(mediaId)
}

export async function uploadMediaService(
  input: { file: unknown; mediaType?: string },
  adminId: number
): Promise<MediaMutationResult> {
  const mediaType = (input.mediaType ?? "product_image") as NonNullable<
    NewMedia["mediaType"]
  >

  if (!ALLOWED_MEDIA_TYPES.includes(mediaType)) {
    return { success: false, message: "نوع رسانه انتخاب‌شده معتبر نیست." }
  }

  try {
    const media = await uploadMedia({ file: input.file, mediaType })

    db.insert(adminLogs)
      .values({
        adminId,
        action: "MEDIA_UPLOADED",
        entity: "media",
        entityId: media.id,
        description: `فایل «${media.originalName}» بارگذاری شد.`,
        metadata: JSON.stringify({
          mediaType,
          filename: media.filename,
        }),
      })
      .run()

    return {
      success: true,
      message: "فایل با موفقیت بارگذاری شد.",
      mediaId: media.id,
    }
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "بارگذاری فایل ناموفق بود.",
    }
  }
}

export async function deleteMediaService(
  mediaId: number,
  adminId: number
): Promise<MediaMutationResult> {
  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    return { success: false, message: "شناسه رسانه معتبر نیست." }
  }

  const media = await getMediaByIdRepository(mediaId)

  if (!media) {
    return { success: false, message: "فایل رسانه پیدا نشد." }
  }

  const usages = await getMediaUsageRepository(mediaId)

  if (usages.length > 0) {
    return {
      success: false,
      message: `این فایل در ${usages.length} مکان استفاده شده و قابل حذف نیست. ابتدا ارجاع‌ها را حذف کنید.`,
    }
  }

  await deleteMedia(media.id)
  await deleteImageFromStorage(media.path)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "MEDIA_DELETED",
      entity: "media",
      entityId: media.id,
      description: `فایل «${media.originalName}» حذف شد.`,
      metadata: JSON.stringify({ filename: media.filename, url: media.url }),
    })
    .run()

  return { success: true, message: "فایل حذف شد." }
}

/**
 * Removes unreferenced media rows and their files. The cap prevents one
 * request from blocking the event loop on a very large library.
 */
export async function cleanupOrphanMediaService(
  adminId: number,
  limit = 200
): Promise<MediaMutationResult> {
  const orphans = await getOrphanMediaRepository()

  if (orphans.length === 0) {
    return { success: true, message: "فایل یتیمی برای پاک‌سازی وجود ندارد." }
  }

  const target = orphans.slice(0, limit)
  let removed = 0

  for (const orphan of target) {
    await deleteMedia(orphan.id).catch(() => undefined)
    await deleteImageFromStorage(orphan.path)
    removed += 1
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "MEDIA_ORPHANS_CLEANED",
      entity: "media",
      entityId: null,
      description: `${removed} فایل بدون استفاده پاک‌سازی شد.`,
      metadata: JSON.stringify({
        removed,
        remaining: orphans.length - removed,
      }),
    })
    .run()

  return {
    success: true,
    message:
      removed < orphans.length
        ? `${removed} فایل پاک شد. ${orphans.length - removed} فایل دیگر باقی مانده است.`
        : `${removed} فایل بدون استفاده پاک‌سازی شد.`,
  }
}
