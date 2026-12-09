import fs from "node:fs"
import path from "node:path"

import { and, eq, isNull } from "drizzle-orm"

import { db } from "@/db"
import { categories, productCategories, productMedia, products, media } from "@/db/schema"

const PLACEHOLDER_CATEGORY_IMAGE = "/uploads/technology.jpg"

export function isAvailableImage(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false
  const trimmed = url.trim()
  if (!trimmed) return false

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return true
  }

  const relative = trimmed.startsWith("/") ? trimmed.slice(1) : trimmed
  const filePath = path.join(process.cwd(), "public", relative)
  try {
    return fs.existsSync(filePath)
  } catch {
    return false
  }
}

export function isValidCategoryImage(url: string | null | undefined): boolean {
  if (!isAvailableImage(url)) return false
  return url!.trim() !== PLACEHOLDER_CATEGORY_IMAGE
}

export interface CategoryImageFallbackReport {
  categories: number
  updated: number
  skipped: number
  withoutImage: number
}

export async function applyCategoryImageFallback(): Promise<CategoryImageFallbackReport> {
  const report: CategoryImageFallbackReport = {
    categories: 0,
    updated: 0,
    skipped: 0,
    withoutImage: 0,
  }

  const categoryRows = db
    .select({ id: categories.id, image: categories.image })
    .from(categories)
    .where(isNull(categories.deletedAt))
    .all()

  for (const category of categoryRows) {
    report.categories++

    if (isValidCategoryImage(category.image)) {
      report.skipped++
      continue
    }

    const candidates = db
      .select({
        productId: products.id,
        mediaSortOrder: productMedia.sortOrder,
        url: media.url,
      })
      .from(productCategories)
      .innerJoin(products, and(eq(products.id, productCategories.productId), eq(products.status, "active"), isNull(products.deletedAt)))
      .innerJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, true)))
      .innerJoin(media, eq(media.id, productMedia.mediaId))
      .where(eq(productCategories.categoryId, category.id))
      .orderBy(productMedia.sortOrder, products.id)
      .all()

    let chosenUrl: string | null = null
    for (const candidate of candidates) {
      if (isAvailableImage(candidate.url)) {
        chosenUrl = candidate.url!.trim()
        break
      }
    }

    const desired = chosenUrl
    if (category.image === desired) {
      if (desired === null) report.withoutImage++
      continue
    }

    db.update(categories)
      .set({ image: desired, updatedAt: new Date() })
      .where(eq(categories.id, category.id))
      .run()

    if (desired === null) report.withoutImage++
    else report.updated++
  }

  return report
}