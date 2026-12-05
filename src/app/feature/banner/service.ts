import { desc } from "drizzle-orm"

import { db } from "@/db"
import { adminLogs, media } from "@/db/schema"

import {
  createBannerRepository,
  deleteBannerRepository,
  getActiveBannersRepository,
  getBannerByIdRepository,
  getBannersRepository,
  setBannerActiveRepository,
  updateBannerRepository,
} from "./repository"
import type {
  BannerInput,
  BannerListResult,
  BannerMutationResult,
  BannerPlacement,
  StorefrontBanner,
} from "./types"

export async function getAdminBanners(): Promise<BannerListResult> {
  const items = await getBannersRepository()
  return { items, total: items.length }
}

export async function getAdminBanner(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null
  return getBannerByIdRepository(id)
}

export async function getBannerMediaOptions() {
  return db
    .select({
      id: media.id,
      originalName: media.originalName,
      url: media.url,
      mediaType: media.mediaType,
    })
    .from(media)
    .orderBy(desc(media.createdAt), desc(media.id))
    .limit(100)
}

export async function getActiveBanners(
  placement: BannerPlacement
): Promise<StorefrontBanner[]> {
  return getActiveBannersRepository(placement)
}

function normalize(input: BannerInput) {
  const title = String(input.title ?? "").trim()
  const placement = input.placement

  if (!title) {
    return { ok: false as const, message: "عنوان بنر را وارد کنید." }
  }

  if (title.length > 160) {
    return { ok: false as const, message: "عنوان بنر بیش از حد طولانی است." }
  }

  if (placement !== "hero" && placement !== "promotional") {
    return { ok: false as const, message: "جایگاه بنر معتبر نیست." }
  }

  if (input.startsAt && input.endsAt && input.startsAt > input.endsAt) {
    return {
      ok: false as const,
      message: "تاریخ شروع باید قبل از تاریخ پایان باشد.",
    }
  }

  const mediaId =
    input.mediaId && Number.isInteger(input.mediaId) && input.mediaId > 0
      ? input.mediaId
      : null

  return {
    ok: true as const,
    data: {
      ...input,
      title,
      placement,
      mediaId,
      subtitle: input.subtitle?.trim() || null,
      imageUrl: input.imageUrl?.trim() || null,
      linkUrl: input.linkUrl?.trim() || null,
      sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 0,
      isActive: input.isActive ?? true,
    } satisfies BannerInput,
  }
}

export async function createBannerService(
  input: BannerInput,
  adminId: number
): Promise<BannerMutationResult> {
  const normalized = normalize(input)

  if (!normalized.ok) {
    return { success: false, message: normalized.message }
  }

  const created = await createBannerRepository(normalized.data)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BANNER_CREATED",
      entity: "banner",
      entityId: created.id,
      description: `بنر «${normalized.data.title}» ایجاد شد.`,
      metadata: JSON.stringify({ after: normalized.data }),
    })
    .run()

  return {
    success: true,
    message: "بنر ایجاد شد.",
    bannerId: created.id,
  }
}

export async function updateBannerService(
  input: BannerInput,
  adminId: number
): Promise<BannerMutationResult> {
  if (!input.id) {
    return { success: false, message: "شناسه بنر معتبر نیست." }
  }

  const existing = await getBannerByIdRepository(input.id)

  if (!existing) {
    return { success: false, message: "بنر پیدا نشد." }
  }

  const normalized = normalize(input)

  if (!normalized.ok) {
    return { success: false, message: normalized.message }
  }

  const updated = await updateBannerRepository(input.id, normalized.data)

  if (!updated) {
    return { success: false, message: "بنر پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BANNER_UPDATED",
      entity: "banner",
      entityId: input.id,
      description: `بنر «${normalized.data.title}» ویرایش شد.`,
      metadata: JSON.stringify({
        before: existing,
        after: normalized.data,
      }),
    })
    .run()

  return {
    success: true,
    message: "بنر ویرایش شد.",
    bannerId: input.id,
  }
}

export async function setBannerActiveService(
  id: number,
  isActive: boolean,
  adminId: number
): Promise<BannerMutationResult> {
  const updated = await setBannerActiveRepository(id, isActive)

  if (!updated) {
    return { success: false, message: "بنر پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: isActive ? "BANNER_ACTIVATED" : "BANNER_DEACTIVATED",
      entity: "banner",
      entityId: id,
      description: `بنر #${id} ${isActive ? "فعال" : "غیرفعال"} شد.`,
      metadata: JSON.stringify({ after: { isActive } }),
    })
    .run()

  return {
    success: true,
    message: isActive ? "بنر فعال شد." : "بنر غیرفعال شد.",
  }
}

export async function deleteBannerService(
  id: number,
  adminId: number
): Promise<BannerMutationResult> {
  const deleted = await deleteBannerRepository(id)

  if (!deleted) {
    return { success: false, message: "بنر پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BANNER_DELETED",
      entity: "banner",
      entityId: id,
      description: `بنر «${deleted.title}» حذف شد.`,
      metadata: JSON.stringify({ before: deleted }),
    })
    .run()

  return { success: true, message: "بنر حذف شد." }
}
