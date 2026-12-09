import {
  getCategoryParentMap,
  getCandidateProductIds,
  getProductRecommendationProfile,
  markDirty,
  markDirtyMany,
  replaceRecommendations,
  getDirtyProducts,
  deleteDirty,
  getActiveProductIds,
  cleanupInvalidRecommendations,
  getStaleSourceIds,
  getMissingRecommendationSourceIds,
  getProductsSharingCategory,
  getProductsSharingTag,
  getProductsByBrand,
  getProductsSharingVariantAttributes,
  getDirtyCount,
} from "./repository"

import {
  buildProfile as buildScoringProfile,
  rankCandidates,
} from "./scoring"

import type { RecommendationProfileInput } from "./repository"

const MAX_RECOMMENDATIONS = 12
const DEFAULT_BATCH_SIZE = 25

export type RecommendationProcessSummary = {
  processed: number
  generated: number
  failed: number
  dirtyRemaining: number
  durationMs: number
  failures: Array<{ productId: number; message: string }>
}

async function loadScoringProfile(productId: number) {
  const raw = await getProductRecommendationProfile(productId)
  if (!raw) return null

  const categoryParentMap = await getCategoryParentMap()
  const rawForScoring: RecommendationProfileInput = raw

  return {
    raw: rawForScoring,
    profile: buildScoringProfile({
      productId: raw.productId,
      categoryIds: raw.categoryIds,
      categoryParentMap,
      tagIds: raw.tagIds,
      brand: raw.brand,
      brandId: raw.brandId,
      variantColors: raw.variantColors,
      variantSizes: raw.variantSizes,
    }),
  }
}

export async function generateForProduct(productId: number): Promise<number> {
  const source = await loadScoringProfile(productId)
  if (!source) {
    throw new Error("Product is not an eligible active source")
  }

  const candidateIds = await getCandidateProductIds(source.raw)

  const candidateProfiles = []
  for (const candidateId of candidateIds) {
    const candidate = await loadScoringProfile(candidateId)
    if (candidate) candidateProfiles.push(candidate.profile)
  }

  const ranked = rankCandidates(
    source.profile,
    candidateProfiles,
    MAX_RECOMMENDATIONS
  )

  await replaceRecommendations(
    productId,
    ranked.map((item) => ({
      recommendedProductId: item.recommendedProductId,
      similarityScore: item.similarityScore,
      position: item.position,
    }))
  )

  return ranked.length
}

export async function markProductDirty(
  productId: number,
  reason: string
): Promise<void> {
  await markDirty(productId, reason)
}

export async function markAffectedProductsDirty(
  productId: number,
  reason: string
): Promise<void> {
  const source = await getProductRecommendationProfile(productId)
  if (!source) return

  const affected = new Set<number>()

  for (const categoryId of source.categoryIds) {
    const ids = await getProductsSharingCategory(categoryId)
    for (const id of ids) affected.add(id)
  }

  for (const tagId of source.tagIds) {
    const ids = await getProductsSharingTag(tagId)
    for (const id of ids) affected.add(id)
  }

  const brandIds = await getProductsByBrand(source.brand, source.brandId)
  for (const id of brandIds) affected.add(id)

  const variantIds = await getProductsSharingVariantAttributes(
    source.variantColors,
    source.variantSizes
  )
  for (const id of variantIds) affected.add(id)

  affected.delete(productId)
  await markDirtyMany([...affected], reason)
}

export async function markProductAndAffectedDirty(
  productId: number,
  reason: string
): Promise<void> {
  await markDirty(productId, reason)
  await markAffectedProductsDirty(productId, reason)
}

export async function processDirtyProducts(
  batchSize = DEFAULT_BATCH_SIZE
): Promise<RecommendationProcessSummary> {
  const startedAt = Date.now()
  const dirty = await getDirtyProducts(batchSize)

  let processed = 0
  let generated = 0
  let failed = 0
  const failures: Array<{ productId: number; message: string }> = []

  for (const row of dirty) {
    const claimed = await deleteDirty(row.productId)
    if (claimed === 0) continue

    processed += 1
    try {
      const count = await generateForProduct(row.productId)
      generated += count
    } catch (error) {
      failed += 1
      failures.push({
        productId: row.productId,
        message: error instanceof Error ? error.message : "Unknown error",
      })
      await markDirty(
        row.productId,
        row.reason ?? "processing_failed"
      ).catch(() => {})
    }
  }

  const dirtyRemaining = await getDirtyCount()

  return {
    processed,
    generated,
    failed,
    dirtyRemaining,
    durationMs: Date.now() - startedAt,
    failures,
  }
}

export async function processStaleProducts(
  batchSize = DEFAULT_BATCH_SIZE
): Promise<RecommendationProcessSummary> {
  const startedAt = Date.now()
  const staleIds = await getStaleSourceIds(batchSize)

  let processed = 0
  let generated = 0
  let failed = 0
  const failures: Array<{ productId: number; message: string }> = []

  for (const productId of staleIds) {
    processed += 1
    try {
      const count = await generateForProduct(productId)
      generated += count
    } catch (error) {
      failed += 1
      failures.push({
        productId,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    }
  }

  const dirtyRemaining = await getDirtyCount()

  return {
    processed,
    generated,
    failed,
    dirtyRemaining,
    durationMs: Date.now() - startedAt,
    failures,
  }
}

export async function processMissingProducts(
  batchSize = DEFAULT_BATCH_SIZE
): Promise<RecommendationProcessSummary> {
  const startedAt = Date.now()
  const missingIds = await getMissingRecommendationSourceIds(batchSize)

  let processed = 0
  let generated = 0
  let failed = 0
  const failures: Array<{ productId: number; message: string }> = []

  for (const productId of missingIds) {
    processed += 1
    try {
      const count = await generateForProduct(productId)
      generated += count
    } catch (error) {
      failed += 1
      failures.push({
        productId,
        message: error instanceof Error ? error.message : "Unknown error",
      })
    }
  }

  const dirtyRemaining = await getDirtyCount()

  return {
    processed,
    generated,
    failed,
    dirtyRemaining,
    durationMs: Date.now() - startedAt,
    failures,
  }
}

export async function processSpecificProduct(
  productId: number
): Promise<RecommendationProcessSummary> {
  const startedAt = Date.now()
  let processed = 0
  let generated = 0
  let failed = 0
  const failures: Array<{ productId: number; message: string }> = []

  try {
    const count = await generateForProduct(productId)
    processed = 1
    generated = count
  } catch (error) {
    failed = 1
    failures.push({
      productId,
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }

  const dirtyRemaining = await getDirtyCount()

  return {
    processed,
    generated,
    failed,
    dirtyRemaining,
    durationMs: Date.now() - startedAt,
    failures,
  }
}

export async function processAllProducts(
  batchSize = DEFAULT_BATCH_SIZE
): Promise<RecommendationProcessSummary> {
  const startedAt = Date.now()
  let processed = 0
  let generated = 0
  let failed = 0
  const failures: Array<{ productId: number; message: string }> = []

  let offset = 0
  while (true) {
    const ids = await getActiveProductIds(batchSize, offset)
    if (ids.length === 0) break

    for (const productId of ids) {
      processed += 1
      try {
        const count = await generateForProduct(productId)
        generated += count
      } catch (error) {
        failed += 1
        failures.push({
          productId,
          message: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    offset += ids.length
    if (ids.length < batchSize) break
  }

  const dirtyRemaining = await getDirtyCount()

  return {
    processed,
    generated,
    failed,
    dirtyRemaining,
    durationMs: Date.now() - startedAt,
    failures,
  }
}

export async function runCleanup(): Promise<number> {
  return cleanupInvalidRecommendations()
}

export async function getProductRecommendations(
  sourceProductId: number,
  limit = 12
) {
  const { getRecommendations, getFallbackRecommendations } = await import(
    "./repository"
  )

  const primary = await getRecommendations(sourceProductId, limit)
  if (primary.length >= limit) return primary

  const excluded = new Set<number>([
    sourceProductId,
    ...primary.map((item) => item.id),
  ])

  const fallback = await getFallbackRecommendations(
    sourceProductId,
    [...excluded],
    limit - primary.length
  )

  return [...primary, ...fallback]
}

export { DEFAULT_BATCH_SIZE }