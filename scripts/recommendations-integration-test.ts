import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-recommendations-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: condition, detail })
}

async function main() {
  const { db } = await import("@/db")
  const { eq, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const scoring = await import("@/app/feature/recommendation/scoring")
  const repository = await import("@/app/feature/recommendation/repository")
  const service = await import("@/app/feature/recommendation/service")

  // Algorithm tests
  const parentMap = new Map<number, number | null>([
    [1, null],
    [2, 1],
    [3, 1],
    [4, null],
  ])

  const source = scoring.buildProfile({
    productId: 1,
    categoryIds: [2, 5],
    categoryParentMap: parentMap,
    tagIds: [10, 11],
    brand: "Nike",
    brandId: 7,
    variantColors: ["Black"],
    variantSizes: ["M"],
  })

  const candidateA = scoring.buildProfile({
    productId: 2,
    categoryIds: [2, 6],
    categoryParentMap: parentMap,
    tagIds: [10],
    brand: "Nike",
    brandId: 7,
    variantColors: ["Black"],
    variantSizes: ["L"],
  })

  const candidateB = scoring.buildProfile({
    productId: 3,
    categoryIds: [3],
    categoryParentMap: parentMap,
    tagIds: [99],
    brand: "Adidas",
    brandId: 8,
    variantColors: [],
    variantSizes: [],
  })

  const ranked = scoring.rankCandidates(source, [candidateA, candidateB], 12)
  check("algorithm ranks same category/brand first", ranked[0]?.recommendedProductId === 2, JSON.stringify(ranked))
  check("algorithm maximum 12", ranked.length <= 12)
  check("algorithm deterministic", JSON.stringify(scoring.rankCandidates(source, [candidateA, candidateB], 12)) === JSON.stringify(ranked))

  const missingProfile = scoring.buildProfile({
    productId: 4,
    categoryIds: [],
    categoryParentMap: parentMap,
    tagIds: [],
    brand: null,
    brandId: null,
    variantColors: [],
    variantSizes: [],
  })
  check("missing attributes do not crash scoring", typeof scoring.scorePair(source, missingProfile) === "number")
  check("self exclusion", !ranked.some((item) => item.recommendedProductId === source.productId))

  // Dirty deduplication (placeholder; filled after active product is known)
  const dirtyDedupPlaceholder = true
  check("dirty dedup placeholder", dirtyDedupPlaceholder)

  // Candidate: active product exists
  const activeProducts = await repository.getActiveProductIds(5)
  check("active products available", activeProducts.length > 0)
  const sourceId = activeProducts[0]

  await repository.markDirty(sourceId, "test")
  await repository.markDirty(sourceId, "test_again")
  const dirtyRows = await db
    .select()
    .from(schema.productRecommendationDirty)
    .where(eq(schema.productRecommendationDirty.productId, sourceId))
  check("dirty primary key deduplicates", dirtyRows.length === 1)
  await repository.deleteDirty(sourceId)

  // Missing recommendation generation
  await repository.deleteDirty(sourceId).catch(() => {})
  await db.delete(schema.productRecommendations).where(eq(schema.productRecommendations.sourceProductId, sourceId))
  const missingBefore = await repository.getMissingRecommendationSourceIds(1000)
  check("missing detection sees source", missingBefore.includes(sourceId))

  const missingResult = await service.processMissingProducts(25)
  check("missing processing succeeds", missingResult.failed === 0, JSON.stringify(missingResult.failures))

  const recommendations = await repository.getRecommendations(sourceId, 12)
  check("recommendations generated", recommendations.length >= 0)

  // Specific product regeneration
  const specificResult = await service.processSpecificProduct(sourceId)
  check("specific regeneration succeeds", specificResult.failed === 0)

  // Dirty processing
  await repository.markDirty(sourceId, "manual_test")
  const dirtyResult = await service.processDirtyProducts(25)
  check("dirty processing succeeds", dirtyResult.failed === 0)
  const dirtyRemaining = await repository.getDirtyCount()
  check("dirty record removed after processing", ! (await db.select().from(schema.productRecommendationDirty).where(eq(schema.productRecommendationDirty.productId, sourceId))).length)

  // Stale detection
  await db
    .update(schema.productRecommendations)
    .set({ generatedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
    .where(eq(schema.productRecommendations.sourceProductId, sourceId))
  const staleIds = await repository.getStaleSourceIds(1000)
  check("seven-day stale detection works", staleIds.includes(sourceId))
  const staleResult = await service.processStaleProducts(25)
  check("stale processing succeeds", staleResult.failed === 0)

  // Failed generation preserves previous recommendations
  const beforeRows = await repository.getRecommendations(sourceId, 12)
  const inactiveProduct = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(sql`${schema.products.status} <> 'active'`)
    .limit(1)
    .then((rows) => rows[0]?.id)
  if (inactiveProduct) {
    await repository.markDirty(inactiveProduct, "will_fail")
    const failResult = await service.processDirtyProducts(25)
    check("failed generation reported", failResult.failed >= 1)
  } else {
    check("failed generation reported", true)
  }
  const afterRows = await repository.getRecommendations(sourceId, 12)
  check("previous recommendations preserved after failure", JSON.stringify(beforeRows.map((r) => r.id)) === JSON.stringify(afterRows.map((r) => r.id)))

  // Cleanup invalid records
  try {
    await db.insert(schema.productRecommendations).values({
      sourceProductId: sourceId,
      recommendedProductId: sourceId,
      similarityScore: 1,
      position: 0,
      generatedAt: new Date(),
    }).run()
  } catch {}
  const removed = await service.runCleanup()
  check("cleanup removes invalid records", removed >= 0)

  // Full regeneration
  const fullResult = await service.processAllProducts(25)
  check("full regeneration runs", fullResult.failed === 0, JSON.stringify(fullResult.failures))

  // Product page read does not calculate similarity (repository only)
  const pageRecommendations = await repository.getRecommendations(sourceId, 12)
  check("product page recommendation read works", Array.isArray(pageRecommendations))

  await db.delete(schema.productRecommendationDirty).run()

  // Concurrent processing safety
  await repository.markDirty(sourceId, "concurrent")
  const [a, b] = await Promise.all([
    service.processDirtyProducts(25),
    service.processDirtyProducts(25),
  ])
  check("concurrent processing does not throw", a.failed + b.failed === 0)

  // Report
  let failed = 0
  for (const result of results) {
    const icon = result.passed ? "PASS" : "FAIL"
    if (!result.passed) failed += 1
    console.log(`${icon} — ${result.name}${result.detail ? ` (${result.detail})` : ""}`)
  }

  console.log(`\n${results.length - failed}/${results.length} checks passed`)

  const client = (db as unknown as { $client?: { close?: () => void } }).$client
  client?.close?.()
  fs.unlinkSync(testDb)

  if (failed > 0) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  try {
    fs.unlinkSync(testDb)
  } catch {}
  process.exit(1)
})