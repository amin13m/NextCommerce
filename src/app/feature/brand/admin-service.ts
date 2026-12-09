import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  createBrandAdminRepository,
  deleteBrandAdminRepository,
  getBrandByIdAdminRepository,
  getBrandNameConflictRepository,
  getBrandProductsRepository,
  getBrandSlugConflictRepository,
  getBrandsAdminRepository,
  setBrandActiveAdminRepository,
  updateBrandAdminRepository,
} from "./admin-repository"
import { slugify } from "./repository"
import { media } from "@/db/schema"
import { desc } from "drizzle-orm"

import {
  getProductsByBrand,
  markDirtyMany,
} from "@/app/feature/recommendation/repository"
import type {
  AdminBrandListResult,
  BrandAdminInput,
  BrandAdminMutationResult,
} from "./types"

export async function getAdminBrands(
  search?: string,
  page = 1
): Promise<AdminBrandListResult> {
  const { rows, total, page: currentPage, pageSize } =
    await getBrandsAdminRepository({ search, page })

  return {
    items: rows,
    total,
    page: currentPage,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getLogoMediaOptions() {
  return db
    .select({
      id: media.id,
      originalName: media.originalName,
      url: media.url,
    })
    .from(media)
    .orderBy(desc(media.createdAt), desc(media.id))
    .limit(100)
}

export async function getAdminBrandDetail(id: number) {  if (!Number.isInteger(id) || id <= 0) return null

  const brand = await getBrandByIdAdminRepository(id)

  if (!brand) return null

  const products = await getBrandProductsRepository(id, brand.name)

  return { brand, products }
}

function normalizeInput(input: BrandAdminInput) {
  const name = String(input.name ?? "").trim()

  if (!name) {
    return { ok: false as const, message: "نام برند نمی‌تواند خالی باشد." }
  }

  if (name.length > 80) {
    return { ok: false as const, message: "نام برند بیش از حد طولانی است." }
  }

  const slug = (input.slug?.trim() || slugify(name) || `brand-${Date.now()}`)
    .toLowerCase()
    .slice(0, 120)

  const logoMediaId =
    input.logoMediaId && Number.isInteger(input.logoMediaId) && input.logoMediaId > 0
      ? input.logoMediaId
      : null

  return {
    ok: true as const,
    data: {
      name,
      slug,
      description: input.description?.trim() || null,
      website: input.website?.trim() || null,
      logoMediaId,
      seoTitle: input.seoTitle?.trim() || null,
      seoDescription: input.seoDescription?.trim() || null,
      isActive: input.isActive ?? true,
    },
  }
}

export async function createBrandAdminService(
  input: BrandAdminInput,
  adminId: number
): Promise<BrandAdminMutationResult> {
  const normalized = normalizeInput(input)

  if (!normalized.ok) {
    return { success: false, message: normalized.message }
  }

  const [nameConflict, slugConflict] = await Promise.all([
    getBrandNameConflictRepository(normalized.data.name),
    getBrandSlugConflictRepository(normalized.data.slug),
  ])

  if (nameConflict) {
    return { success: false, message: "برندی با این نام وجود دارد." }
  }

  if (slugConflict) {
    return { success: false, message: "اسلاگ برند تکراری است." }
  }

  const created = await createBrandAdminRepository(normalized.data)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BRAND_CREATED",
      entity: "brand",
      entityId: created.id,
      description: `برند «${created.name}» ایجاد شد.`,
      metadata: JSON.stringify({ after: normalized.data }),
    })
    .run()

  return {
    success: true,
    message: "برند ایجاد شد.",
    brandId: created.id,
  }
}

export async function updateBrandAdminService(
  input: BrandAdminInput,
  adminId: number
): Promise<BrandAdminMutationResult> {
  if (!input.id) {
    return { success: false, message: "شناسه برند معتبر نیست." }
  }

  const normalized = normalizeInput(input)

  if (!normalized.ok) {
    return { success: false, message: normalized.message }
  }

  const existing = await getBrandByIdAdminRepository(input.id)

  if (!existing) {
    return { success: false, message: "برند پیدا نشد." }
  }

  const [nameConflict, slugConflict] = await Promise.all([
    getBrandNameConflictRepository(normalized.data.name, input.id),
    getBrandSlugConflictRepository(normalized.data.slug, input.id),
  ])

  if (nameConflict) {
    return { success: false, message: "برندی با این نام وجود دارد." }
  }

  if (slugConflict) {
    return { success: false, message: "اسلاگ برند تکراری است." }
  }

  const updated = await updateBrandAdminRepository(input.id, normalized.data)

  if (!updated) {
    return { success: false, message: "برند پیدا نشد." }
  }

  const affected = new Set([
    ...(await getProductsByBrand(existing.name, existing.id)),
    ...(await getProductsByBrand(normalized.data.name, input.id)),
  ])
  await markDirtyMany([...affected], "brand_changed").catch(() => {})

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BRAND_UPDATED",
      entity: "brand",
      entityId: input.id,
      description: `برند «${updated.name}» ویرایش شد.`,
      metadata: JSON.stringify({
        before: existing,
        after: normalized.data,
      }),
    })
    .run()

  return {
    success: true,
    message: "برند ویرایش شد.",
    brandId: input.id,
  }
}

export async function setBrandActiveAdminService(
  id: number,
  isActive: boolean,
  adminId: number
): Promise<BrandAdminMutationResult> {
  const updated = await setBrandActiveAdminRepository(id, isActive)

  if (!updated) {
    return { success: false, message: "برند پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: isActive ? "BRAND_ACTIVATED" : "BRAND_DEACTIVATED",
      entity: "brand",
      entityId: id,
      description: `برند «${updated.name}» ${isActive ? "فعال" : "غیرفعال"} شد.`,
      metadata: JSON.stringify({ after: { isActive } }),
    })
    .run()

  return {
    success: true,
    message: isActive ? "برند فعال شد." : "برند غیرفعال شد.",
  }
}

export async function deleteBrandAdminService(
  id: number,
  adminId: number
): Promise<BrandAdminMutationResult> {
  const productsBeforeDelete = await getProductsByBrand(
    (await getBrandByIdAdminRepository(id))?.name ?? null,
    id
  )
  await markDirtyMany(productsBeforeDelete, "brand_deleted").catch(() => {})

  const result = await deleteBrandAdminRepository(id)

  if (!result.ok) {
    return {
      success: false,
      message: `این برند به ${result.productCount} محصول متصل است. ابتدا محصولات را منتقل کنید یا برند را غیرفعال کنید.`,
    }
  }

  if (!result.deleted) {
    return { success: false, message: "برند پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "BRAND_DELETED",
      entity: "brand",
      entityId: id,
      description: `برند «${result.deleted.name}» حذف شد.`,
      metadata: JSON.stringify({ before: result.deleted }),
    })
    .run()

  return { success: true, message: "برند حذف شد." }
}
