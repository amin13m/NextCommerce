export type RecommendationProfile = {
  productId: number
  categoryIds: number[]
  rootCategoryIds: number[]
  subcategoryIds: number[]
  tagIds: number[]
  brand: string | null
  brandId: number | null
  variantColors: string[]
  variantSizes: string[]
}

export function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

export function normalizeBrand(value: string | null | undefined): string {
  return normalizeText(value).replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").trim()
}

export function uniqueNumbers(values: number[]): number[] {
  return [...new Set(values.filter((value) => Number.isInteger(value)))]
}

export function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
}

export function jaccard<T>(a: T[], b: T[]): number {
  const left = new Set(a)
  const right = new Set(b)

  if (left.size === 0 && right.size === 0) return 0

  let intersection = 0
  for (const value of left) {
    if (right.has(value)) intersection += 1
  }

  const union = left.size + right.size - intersection
  return union === 0 ? 0 : intersection / union
}

export function buildProfile(input: {
  productId: number
  categoryIds: number[]
  categoryParentMap: Map<number, number | null>
  tagIds: number[]
  brand: string | null
  brandId: number | null
  variantColors: string[]
  variantSizes: string[]
}): RecommendationProfile {
  const categoryIds = uniqueNumbers(input.categoryIds)
  const rootCategoryIds: number[] = []
  const subcategoryIds: number[] = []

  for (const categoryId of categoryIds) {
    const parentId = input.categoryParentMap.get(categoryId)
    if (parentId === null || parentId === undefined) {
      rootCategoryIds.push(categoryId)
    } else {
      subcategoryIds.push(categoryId)
      rootCategoryIds.push(parentId)
    }
  }

  return {
    productId: input.productId,
    categoryIds,
    rootCategoryIds: uniqueNumbers(rootCategoryIds),
    subcategoryIds: uniqueNumbers(subcategoryIds),
    tagIds: uniqueNumbers(input.tagIds),
    brand: input.brand,
    brandId: input.brandId,
    variantColors: uniqueStrings(input.variantColors),
    variantSizes: uniqueStrings(input.variantSizes),
  }
}

export const RECOMMENDATION_WEIGHTS = {
  rootCategory: 300,
  subcategory: 250,
  tags: 250,
  brand: 150,
  variant: 50,
} as const

export function scorePair(
  source: RecommendationProfile,
  candidate: RecommendationProfile
): number {
  const rootScore =
    jaccard(source.rootCategoryIds, candidate.rootCategoryIds) *
    RECOMMENDATION_WEIGHTS.rootCategory

  const subcategoryScore =
    jaccard(source.subcategoryIds, candidate.subcategoryIds) *
    RECOMMENDATION_WEIGHTS.subcategory

  const tagScore =
    jaccard(source.tagIds, candidate.tagIds) * RECOMMENDATION_WEIGHTS.tags

  let brandScore = 0
  const sourceBrand = normalizeBrand(source.brand)
  const candidateBrand = normalizeBrand(candidate.brand)

  if (
    source.brandId !== null &&
    source.brandId === candidate.brandId
  ) {
    brandScore = RECOMMENDATION_WEIGHTS.brand
  } else if (sourceBrand && sourceBrand === candidateBrand) {
    brandScore = RECOMMENDATION_WEIGHTS.brand
  }

  const colorScore = jaccard(source.variantColors, candidate.variantColors)
  const sizeScore = jaccard(source.variantSizes, candidate.variantSizes)

  let variantScore = 0
  if (
    source.variantColors.length > 0 ||
    source.variantSizes.length > 0 ||
    candidate.variantColors.length > 0 ||
    candidate.variantSizes.length > 0
  ) {
    variantScore =
      ((colorScore + sizeScore) / 2) * RECOMMENDATION_WEIGHTS.variant
  }

  return Math.round(rootScore + subcategoryScore + tagScore + brandScore + variantScore)
}

export function rankCandidates(
  source: RecommendationProfile,
  candidates: RecommendationProfile[],
  limit = 12
): Array<{ recommendedProductId: number; similarityScore: number; position: number }> {
  return candidates
    .filter((candidate) => candidate.productId !== source.productId)
    .map((candidate) => ({
      recommendedProductId: candidate.productId,
      similarityScore: scorePair(source, candidate),
    }))
    .sort((a, b) => {
      if (b.similarityScore !== a.similarityScore) {
        return b.similarityScore - a.similarityScore
      }
      return a.recommendedProductId - b.recommendedProductId
    })
    .slice(0, limit)
    .map((item, index) => ({
      recommendedProductId: item.recommendedProductId,
      similarityScore: item.similarityScore,
      position: index,
    }))
}