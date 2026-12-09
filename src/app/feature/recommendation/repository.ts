import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  categories,
  media,
  productCategories,
  productMedia,
  productRecommendationDirty,
  productRecommendations,
  productTags,
  productVariants,
  products,
} from "@/db/schema"

type DbExecutor = typeof db

export type RecommendationProfileInput = {
  productId: number
  categoryIds: number[]
  tagIds: number[]
  brand: string | null
  brandId: number | null
  variantColors: string[]
  variantSizes: string[]
}

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export function getExecutor(tx?: DbExecutor) {
  return tx ?? db
}

export async function getProductRecommendationProfile(
  productId: number,
  executor: DbExecutor = db
): Promise<RecommendationProfileInput | null> {
  const product = await executor
    .select({
      id: products.id,
      brand: products.brand,
      brandId: products.brandId,
      status: products.status,
      deletedAt: products.deletedAt,
    })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1)
    .then((rows) => rows[0])

  if (!product || product.status !== "active" || product.deletedAt) {
    return null
  }

  const categoryRows = await executor
    .select({ categoryId: productCategories.categoryId })
    .from(productCategories)
    .where(eq(productCategories.productId, productId))

  const tagRows = await executor
    .select({ tagId: productTags.tagId })
    .from(productTags)
    .where(eq(productTags.productId, productId))

  const variantRows = await executor
    .select({ color: productVariants.color, size: productVariants.size })
    .from(productVariants)
    .where(
      and(
        eq(productVariants.productId, productId),
        eq(productVariants.isActive, true)
      )
    )

  return {
    productId: product.id,
    categoryIds: categoryRows.map((row) => row.categoryId),
    tagIds: tagRows.map((row) => row.tagId),
    brand: product.brand,
    brandId: product.brandId,
    variantColors: variantRows
      .map((row) => row.color)
      .filter((value): value is string => Boolean(value)),
    variantSizes: variantRows
      .map((row) => row.size)
      .filter((value): value is string => Boolean(value)),
  }
}

export async function getCategoryParentMap(
  executor: DbExecutor = db
): Promise<Map<number, number | null>> {
  const rows = await executor
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories)

  return new Map(rows.map((row) => [row.id, row.parentId]))
}

export async function getActiveProductIds(
  limit: number,
  offset = 0,
  executor: DbExecutor = db
): Promise<number[]> {
  const rows = await executor
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.status, "active"), isNull(products.deletedAt)))
    .orderBy(asc(products.id))
    .limit(limit)
    .offset(offset)

  return rows.map((row) => row.id)
}

export async function getCandidateProductIds(
  source: RecommendationProfileInput,
  executor: DbExecutor = db
): Promise<number[]> {
  const ids = new Set<number>()

  if (source.categoryIds.length > 0) {
    const rows = await executor
      .select({ productId: productCategories.productId })
      .from(productCategories)
      .where(inArray(productCategories.categoryId, source.categoryIds))

    for (const row of rows) ids.add(row.productId)
  }

  if (source.tagIds.length > 0) {
    const rows = await executor
      .select({ productId: productTags.productId })
      .from(productTags)
      .where(inArray(productTags.tagId, source.tagIds))

    for (const row of rows) ids.add(row.productId)
  }

  const brandConditions = []
  if (source.brandId !== null) {
    brandConditions.push(eq(products.brandId, source.brandId))
  }
  if (source.brand) {
    brandConditions.push(eq(products.brand, source.brand))
  }

  if (brandConditions.length > 0) {
    const rows = await executor
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.status, "active"),
          isNull(products.deletedAt),
          or(...brandConditions)
        )
      )

    for (const row of rows) ids.add(row.id)
  }

  if (source.variantColors.length > 0 || source.variantSizes.length > 0) {
    const conditions = []
    if (source.variantColors.length > 0) {
      conditions.push(inArray(productVariants.color, source.variantColors))
    }
    if (source.variantSizes.length > 0) {
      conditions.push(inArray(productVariants.size, source.variantSizes))
    }

    const rows = await executor
      .select({ productId: productVariants.productId })
      .from(productVariants)
      .where(and(eq(productVariants.isActive, true), or(...conditions)))

    for (const row of rows) {
      if (row.productId !== null) ids.add(row.productId)
    }
  }

  ids.delete(source.productId)
  return [...ids]
}

export async function markDirty(
  productId: number,
  reason: string,
  executor: DbExecutor = db
): Promise<void> {
  await executor
    .insert(productRecommendationDirty)
    .values({
      productId,
      reason,
      requestedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: productRecommendationDirty.productId,
      set: {
        reason,
        requestedAt: new Date(),
      },
    })
}

export async function markDirtyMany(
  productIds: number[],
  reason: string,
  executor: DbExecutor = db
): Promise<void> {
  const uniqueIds = [...new Set(productIds)]
  for (const productId of uniqueIds) {
    await markDirty(productId, reason, executor)
  }
}

export async function getDirtyProducts(
  limit: number,
  executor: DbExecutor = db
): Promise<Array<{ productId: number; reason: string | null; requestedAt: Date }>> {
  return executor
    .select({
      productId: productRecommendationDirty.productId,
      reason: productRecommendationDirty.reason,
      requestedAt: productRecommendationDirty.requestedAt,
    })
    .from(productRecommendationDirty)
    .orderBy(asc(productRecommendationDirty.requestedAt))
    .limit(limit)
}

export async function deleteDirty(
  productId: number,
  executor: DbExecutor = db
): Promise<number> {
  const result = executor
    .delete(productRecommendationDirty)
    .where(eq(productRecommendationDirty.productId, productId))
    .run()

  return Number(result.changes ?? 0)
}

export async function replaceRecommendations(
  sourceProductId: number,
  rows: Array<{
    recommendedProductId: number
    similarityScore: number
    position: number
  }>,
  executor: DbExecutor = db
): Promise<void> {
  await executor
    .delete(productRecommendations)
    .where(eq(productRecommendations.sourceProductId, sourceProductId))

  if (rows.length > 0) {
    await executor.insert(productRecommendations).values(
      rows.map((row) => ({
        sourceProductId,
        recommendedProductId: row.recommendedProductId,
        similarityScore: row.similarityScore,
        position: row.position,
        generatedAt: new Date(),
      }))
    )
  }
}

export async function cleanupInvalidRecommendations(
  executor: DbExecutor = db
): Promise<number> {
  const result = await executor.run(sql`
    DELETE FROM product_recommendations
    WHERE source_product_id = recommended_product_id
       OR source_product_id NOT IN (
         SELECT id FROM products WHERE status = 'active' AND deleted_at IS NULL
       )
       OR recommended_product_id NOT IN (
         SELECT id FROM products WHERE status = 'active' AND deleted_at IS NULL
       )
  `)

  return Number(result.changes ?? 0)
}

export type RecommendedProductCard = {
  id: number
  name: string
  slug: string
  brand: string | null
  price: number
  discount: number
  stock: number
  rating: number
  ratingCount: number
  media: Array<{
    id: number
    url: string
    filename: string
    originalName: string
    sortOrder: number
    isPrimary: boolean
  }>
  similarityScore: number
}

export async function getRecommendations(
  sourceProductId: number,
  limit = 12,
  executor: DbExecutor = db
): Promise<RecommendedProductCard[]> {
  const rows = await executor
    .select({
      recommendedProductId: productRecommendations.recommendedProductId,
      similarityScore: productRecommendations.similarityScore,
      position: productRecommendations.position,
      id: products.id,
      name: products.name,
      slug: products.slug,
      brand: products.brand,
      price: products.price,
      discount: products.discount,
      stock: products.stock,
      rating: products.rating,
      ratingCount: products.ratingCount,
    })
    .from(productRecommendations)
    .innerJoin(products, eq(products.id, productRecommendations.recommendedProductId))
    .where(
      and(
        eq(productRecommendations.sourceProductId, sourceProductId),
        eq(products.status, "active"),
        isNull(products.deletedAt)
      )
    )
    .orderBy(asc(productRecommendations.position), sql`${productRecommendations.similarityScore} DESC`)
    .limit(limit)

  if (rows.length === 0) return []

  const productIds = rows.map((row) => row.id)
  const mediaRows = await executor
    .select({
      productId: productMedia.productId,
      mediaId: media.id,
      url: media.url,
      filename: media.filename,
      originalName: media.originalName,
      sortOrder: productMedia.sortOrder,
      isPrimary: productMedia.isPrimary,
    })
    .from(productMedia)
    .innerJoin(media, eq(media.id, productMedia.mediaId))
    .where(inArray(productMedia.productId, productIds))

  const mediaByProduct = new Map<number, RecommendedProductCard["media"]>()
  for (const mediaRow of mediaRows) {
    const list = mediaByProduct.get(mediaRow.productId) ?? []
    list.push({
      id: mediaRow.mediaId,
      url: mediaRow.url,
      filename: mediaRow.filename,
      originalName: mediaRow.originalName,
      sortOrder: mediaRow.sortOrder,
      isPrimary: Boolean(mediaRow.isPrimary),
    })
    mediaByProduct.set(mediaRow.productId, list)
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand,
    price: row.price,
    discount: row.discount,
    stock: row.stock,
    rating: row.rating,
    ratingCount: row.ratingCount,
    media: (mediaByProduct.get(row.id) ?? []).sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder
    ),
    similarityScore: row.similarityScore,
  }))
}

/**
 * Read-only, relevant fallback used only when the precomputed table does not
 * cover a product yet (for example right after a reseed, before the batch
 * processor has run). Candidates must share a category, tag or brand with the
 * source, so the section never fills with unrelated products.
 */
export async function getFallbackRecommendations(
  sourceProductId: number,
  excludeIds: number[],
  limit: number,
  executor: DbExecutor = db
): Promise<RecommendedProductCard[]> {
  if (limit <= 0) return []

  const source = await getProductRecommendationProfile(sourceProductId, executor)
  if (!source) return []

  const excluded = new Set<number>([sourceProductId, ...excludeIds])
  const candidateIds = new Set<number>()

  if (source.categoryIds.length > 0) {
    const rows = await executor
      .select({ productId: productCategories.productId })
      .from(productCategories)
      .innerJoin(products, eq(products.id, productCategories.productId))
      .where(
        and(
          inArray(productCategories.categoryId, source.categoryIds),
          eq(products.status, "active"),
          isNull(products.deletedAt)
        )
      )
    for (const row of rows) candidateIds.add(row.productId)
  }

  if (source.tagIds.length > 0) {
    const rows = await executor
      .select({ productId: productTags.productId })
      .from(productTags)
      .innerJoin(products, eq(products.id, productTags.productId))
      .where(
        and(
          inArray(productTags.tagId, source.tagIds),
          eq(products.status, "active"),
          isNull(products.deletedAt)
        )
      )
    for (const row of rows) candidateIds.add(row.productId)
  }

  const brandConditions = []
  if (source.brandId !== null) brandConditions.push(eq(products.brandId, source.brandId))
  if (source.brand) brandConditions.push(eq(products.brand, source.brand))
  if (brandConditions.length > 0) {
    const rows = await executor
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.status, "active"),
          isNull(products.deletedAt),
          or(...brandConditions)
        )
      )
    for (const row of rows) candidateIds.add(row.id)
  }

  const ids = [...candidateIds].filter((id) => !excluded.has(id))
  if (ids.length === 0) return []

  const productRows = await executor
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      brand: products.brand,
      price: products.price,
      discount: products.discount,
      stock: products.stock,
      rating: products.rating,
      ratingCount: products.ratingCount,
    })
    .from(products)
    .where(
      and(
        inArray(products.id, ids),
        eq(products.status, "active"),
        isNull(products.deletedAt)
      )
    )
    .orderBy(sql`${products.rating} DESC`, asc(products.id))
    .limit(limit)

  if (productRows.length === 0) return []

  const productIds = productRows.map((row) => row.id)
  const mediaRows = await executor
    .select({
      productId: productMedia.productId,
      mediaId: media.id,
      url: media.url,
      filename: media.filename,
      originalName: media.originalName,
      sortOrder: productMedia.sortOrder,
      isPrimary: productMedia.isPrimary,
    })
    .from(productMedia)
    .innerJoin(media, eq(media.id, productMedia.mediaId))
    .where(inArray(productMedia.productId, productIds))

  const mediaByProduct = new Map<number, RecommendedProductCard["media"]>()
  for (const mediaRow of mediaRows) {
    const list = mediaByProduct.get(mediaRow.productId) ?? []
    list.push({
      id: mediaRow.mediaId,
      url: mediaRow.url,
      filename: mediaRow.filename,
      originalName: mediaRow.originalName,
      sortOrder: mediaRow.sortOrder,
      isPrimary: Boolean(mediaRow.isPrimary),
    })
    mediaByProduct.set(mediaRow.productId, list)
  }

  return productRows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brand,
    price: row.price,
    discount: row.discount,
    stock: row.stock,
    rating: row.rating,
    ratingCount: row.ratingCount,
    media: (mediaByProduct.get(row.id) ?? []).sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder
    ),
    similarityScore: 0,
  }))
}

export async function getDirtyCount(executor: DbExecutor = db): Promise<number> {
  const row = await executor
    .select({ count: sql<number>`count(*)` })
    .from(productRecommendationDirty)
    .then((rows) => rows[0])

  return Number(row?.count ?? 0)
}

export async function getStaleSourceIds(
  limit: number,
  executor: DbExecutor = db
): Promise<number[]> {
  const cutoff = new Date(Date.now() - SEVEN_DAYS_MS)

  const activeIds = await getActiveProductIds(100000, 0, executor)
  if (activeIds.length === 0) return []

  const generatedRows = await executor
    .select({
      sourceProductId: productRecommendations.sourceProductId,
      generatedAt: sql<Date>`max(${productRecommendations.generatedAt})`,
    })
    .from(productRecommendations)
    .where(inArray(productRecommendations.sourceProductId, activeIds))
    .groupBy(productRecommendations.sourceProductId)

  const latestBySource = new Map(
    generatedRows.map((row) => [row.sourceProductId, row.generatedAt])
  )

  const stale: number[] = []
  for (const id of activeIds) {
    const generatedAt = latestBySource.get(id)
    if (!generatedAt || new Date(generatedAt) < cutoff) {
      stale.push(id)
      if (stale.length >= limit) break
    }
  }

  return stale
}

export async function getMissingRecommendationSourceIds(
  limit: number,
  executor: DbExecutor = db
): Promise<number[]> {
  const activeIds = await getActiveProductIds(100000, 0, executor)
  if (activeIds.length === 0) return []

  const rows = await executor
    .select({ sourceProductId: productRecommendations.sourceProductId })
    .from(productRecommendations)
    .where(inArray(productRecommendations.sourceProductId, activeIds))
    .groupBy(productRecommendations.sourceProductId)

  const existing = new Set(rows.map((row) => row.sourceProductId))
  const missing = activeIds.filter((id) => !existing.has(id)).slice(0, limit)
  return missing
}

export async function getProductsSharingCategory(
  categoryId: number,
  executor: DbExecutor = db
): Promise<number[]> {
  const rows = await executor
    .select({ productId: productCategories.productId })
    .from(productCategories)
    .innerJoin(products, eq(products.id, productCategories.productId))
    .where(
      and(
        eq(productCategories.categoryId, categoryId),
        eq(products.status, "active"),
        isNull(products.deletedAt)
      )
    )

  return rows.map((row) => row.productId)
}

export async function getProductsSharingTag(
  tagId: number,
  executor: DbExecutor = db
): Promise<number[]> {
  const rows = await executor
    .select({ productId: productTags.productId })
    .from(productTags)
    .innerJoin(products, eq(products.id, productTags.productId))
    .where(
      and(
        eq(productTags.tagId, tagId),
        eq(products.status, "active"),
        isNull(products.deletedAt)
      )
    )

  return rows.map((row) => row.productId)
}

export async function getProductsByBrand(
  brand: string | null,
  brandId: number | null,
  executor: DbExecutor = db
): Promise<number[]> {
  const conditions = []
  if (brandId !== null) conditions.push(eq(products.brandId, brandId))
  if (brand) conditions.push(eq(products.brand, brand))

  if (conditions.length === 0) return []

  const rows = await executor
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        eq(products.status, "active"),
        isNull(products.deletedAt),
        or(...conditions)
      )
    )

  return rows.map((row) => row.id)
}

export async function getProductsSharingVariantAttributes(
  colors: string[],
  sizes: string[],
  executor: DbExecutor = db
): Promise<number[]> {
  const conditions = []
  if (colors.length > 0) conditions.push(inArray(productVariants.color, colors))
  if (sizes.length > 0) conditions.push(inArray(productVariants.size, sizes))

  if (conditions.length === 0) return []

  const rows = await executor
    .select({ productId: productVariants.productId })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(productVariants.isActive, true),
        eq(products.status, "active"),
        isNull(products.deletedAt),
        or(...conditions)
      )
    )

  return rows
    .map((row) => row.productId)
    .filter((value): value is number => typeof value === "number")
}