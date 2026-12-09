import { and, eq, isNull, sql } from "drizzle-orm"

import { db } from "@/db"
import { categories, productCategories, products } from "@/db/schema"

/**
 * Categories that duplicate a surviving category. Their product links are moved
 * to the survivor and the row is soft-deleted, so no product loses a category
 * when an equivalent one exists.
 */
const MERGE_INTO: Record<string, string> = {
  audio: "tv-audio",
  "storage-devices": "storage",
  wearables: "smartwatches",
  kitchen: "kitchen-appliances",
  charging: "power-charging",
  "input-devices": "computer-accessories",
  "bags-cases": "digital-accessories",
}

/**
 * Legacy demo categories from earlier seed versions: no products, no children,
 * and no surviving equivalent. They are soft-deleted (never hard-deleted) and
 * their product links are removed in the same transaction.
 */
const OBSOLETE: string[] = [
  "desktops",
  "menswear",
  "womenswear",
  "footwear",
  "fiction",
  "education",
  "stationery",
  "consoles",
  "games",
  "gaming-gear",
  "smart-home",
  "fitness",
  "ball-rackets",
  "sportswear",
  "lego",
  "dolls-toys",
  "lighting",
]

export interface CategoryCleanupReport {
  merged: { from: string; into: string; movedProducts: number }[]
  removed: { slug: string; unlinkedProducts: number }[]
  retained: number
  skipped: { slug: string; reason: string }[]
}

/**
 * Audits the category table and removes redundant legacy categories. A category
 * is only touched when it currently holds zero active products and has no
 * children, so a live catalog is never affected. Merges keep product links by
 * re-pointing them at the surviving category. The whole pass is idempotent.
 */
export async function cleanupCategories(): Promise<CategoryCleanupReport> {
  const report: CategoryCleanupReport = {
    merged: [],
    removed: [],
    retained: 0,
    skipped: [],
  }

  return db.transaction((tx) => {
    const rows = tx.select().from(categories).all()
    const bySlug = new Map(rows.map((row) => [row.slug, row]))
    const childrenOf = new Map<number, number>()

    for (const row of rows) {
      if (row.parentId === null || row.deletedAt) continue
      childrenOf.set(row.parentId, (childrenOf.get(row.parentId) ?? 0) + 1)
    }

    const activeProductsOf = (categoryId: number) =>
      tx
        .select({ total: sql<number>`count(*)` })
        .from(productCategories)
        .innerJoin(
          products,
          and(
            eq(products.id, productCategories.productId),
            eq(products.status, "active"),
            isNull(products.deletedAt)
          )
        )
        .where(eq(productCategories.categoryId, categoryId))
        .get()?.total ?? 0

    const linksOf = (categoryId: number) =>
      tx
        .select({ productId: productCategories.productId })
        .from(productCategories)
        .where(eq(productCategories.categoryId, categoryId))
        .all()

    const softDelete = (categoryId: number) => {
      tx.update(categories)
        .set({ isActive: false, deletedAt: new Date(), updatedAt: new Date() })
        .where(eq(categories.id, categoryId))
        .run()
    }

    const isReusable = (
      row: { id: number; slug: string; deletedAt: Date | null }
    ) => {
      if (row.deletedAt) return "already removed"
      if ((childrenOf.get(row.id) ?? 0) > 0) return "has child categories"
      if (activeProductsOf(row.id) > 0) return "has active products"
      return null
    }

    for (const [slug, targetSlug] of Object.entries(MERGE_INTO)) {
      const source = bySlug.get(slug)
      const target = bySlug.get(targetSlug)

      if (!source) continue
      if (!target || target.deletedAt) {
        report.skipped.push({ slug, reason: `target ${targetSlug} missing` })
        continue
      }

      const blocked = isReusable(source)
      if (blocked) {
        report.skipped.push({ slug, reason: blocked })
        continue
      }

      const links = linksOf(source.id)
      for (const link of links) {
        tx.insert(productCategories)
          .values({ productId: link.productId, categoryId: target.id })
          .onConflictDoNothing()
          .run()
      }
      tx.delete(productCategories)
        .where(eq(productCategories.categoryId, source.id))
        .run()
      softDelete(source.id)

      report.merged.push({
        from: slug,
        into: targetSlug,
        movedProducts: links.length,
      })
    }

    for (const slug of OBSOLETE) {
      const row = bySlug.get(slug)
      if (!row) continue

      const blocked = isReusable(row)
      if (blocked) {
        report.skipped.push({ slug, reason: blocked })
        continue
      }

      const links = linksOf(row.id)
      if (links.length > 0) {
        tx.delete(productCategories)
          .where(eq(productCategories.categoryId, row.id))
          .run()
      }
      softDelete(row.id)

      report.removed.push({ slug, unlinkedProducts: links.length })
    }

    report.retained = tx
      .select({ total: sql<number>`count(*)` })
      .from(categories)
      .where(isNull(categories.deletedAt))
      .get()?.total ?? 0

    return report
  })
}
