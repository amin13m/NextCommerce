import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  getProductsSharingTag,
  markDirtyMany,
} from "@/app/feature/recommendation/repository"

import {
  buildTagSlug,
  deleteTagRepository,
  getAllTagsRepository,
  getTagByIdRepository,
  getTagNameConflictRepository,
  getTagSlugConflictRepository,
  getTagsAdminRepository,
  mergeTagsRepository,
  renameTagRepository,
} from "./admin-repository"
import type {
  TagAdminMutationResult,
  TagAdminListResult,
} from "./admin-types"

export async function getAdminTags(
  search?: string,
  page = 1
): Promise<TagAdminListResult> {
  const { rows, total, page: currentPage, pageSize } =
    await getTagsAdminRepository(search, page)

  return {
    items: rows,
    total,
    page: currentPage,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getAllTagsForMerge() {
  return getAllTagsRepository()
}

export async function renameTagService(
  id: number,
  name: string,
  adminId: number
): Promise<TagAdminMutationResult> {
  const trimmed = name.trim()

  if (!trimmed) {
    return { success: false, message: "نام برچسب نمی‌تواند خالی باشد." }
  }

  if (trimmed.length > 60) {
    return { success: false, message: "نام برچسب بیش از حد طولانی است." }
  }

  const tag = await getTagByIdRepository(id)

  if (!tag) {
    return { success: false, message: "برچسب پیدا نشد." }
  }

  const nameConflict = await getTagNameConflictRepository(trimmed, id)

  if (nameConflict) {
    return {
      success: false,
      message: "برچسب دیگری با این نام وجود دارد. از ادغام استفاده کنید.",
    }
  }

  let slug = buildTagSlug(trimmed)
  const slugConflict = await getTagSlugConflictRepository(slug, id)

  if (slugConflict) {
    slug = `${slug}-${id}`
  }

  const updated = await renameTagRepository(id, trimmed, slug)

  await markDirtyMany(
    await getProductsSharingTag(id),
    "tag_changed"
  ).catch(() => {})

  db.insert(adminLogs)
    .values({
      adminId,
      action: "TAG_RENAMED",
      entity: "tag",
      entityId: id,
      description: `برچسب «${tag.name}» به «${trimmed}» تغییر کرد.`,
      metadata: JSON.stringify({
        before: { name: tag.name, slug: tag.slug },
        after: updated,
      }),
    })
    .run()

  return { success: true, message: "برچسب تغییر نام یافت." }
}

export async function mergeTagsService(
  sourceId: number,
  targetId: number,
  adminId: number
): Promise<TagAdminMutationResult> {
  if (sourceId === targetId) {
    return {
      success: false,
      message: "برچسب مبدأ و مقصد نمی‌توانند یکسان باشند.",
    }
  }

  const [source, target] = await Promise.all([
    getTagByIdRepository(sourceId),
    getTagByIdRepository(targetId),
  ])

  if (!source || !target) {
    return { success: false, message: "یکی از برچسب‌ها پیدا نشد." }
  }

  const { moved } = await mergeTagsRepository(sourceId, targetId)

  await markDirtyMany(
    [
      ...(await getProductsSharingTag(sourceId)),
      ...(await getProductsSharingTag(targetId)),
    ],
    "tag_changed"
  ).catch(() => {})

  db.insert(adminLogs)
    .values({
      adminId,
      action: "TAG_MERGED",
      entity: "tag",
      entityId: targetId,
      description: `برچسب «${source.name}» در «${target.name}» ادغام شد.`,
      metadata: JSON.stringify({
        before: { source, target, moved },
        after: { targetId },
      }),
    })
    .run()

  return {
    success: true,
    message: `برچسب ادغام شد و ${moved} اتصال منتقل شد.`,
  }
}

export async function deleteTagService(
  id: number,
  adminId: number
): Promise<TagAdminMutationResult> {
  const tag = await getTagByIdRepository(id)

  if (!tag) {
    return { success: false, message: "برچسب پیدا نشد." }
  }

  await markDirtyMany(
    await getProductsSharingTag(id),
    "tag_deleted"
  ).catch(() => {})

  await deleteTagRepository(id)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "TAG_DELETED",
      entity: "tag",
      entityId: id,
      description: `برچسب «${tag.name}» حذف شد.`,
      metadata: JSON.stringify({ before: tag }),
    })
    .run()

  return { success: true, message: "برچسب حذف شد." }
}
