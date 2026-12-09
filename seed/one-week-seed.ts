import { fakerFA as faker } from "@faker-js/faker"
import { db } from "@/db"
import { and, eq, inArray, isNull, sql } from "drizzle-orm"

import {
  users,
  addresses,
  sessions,
  notifications,
  notificationReads,
  categories,
  products,
  media,
  productMedia,
  productVariants,
  productCategories,
  productTags,
  productRecommendationDirty,
  tags,
  brands,
  reviews,
  reviewHistory,
  productQuestions,
  productQuestionAnswers,
  wishlist,
  carts,
  cartItems,
  orders,
  orderItems,
  payments,
  paymentEvents,
  orderStatusHistory,
  coupons,
  couponUsages,
  banners,
  customerNotes,
  walletTransactions,
  contactMessages,
  messageReplies,
  inventoryLogs,
  warehouses,
  warehouseStock,
  inventoryMovements,
  inventoryReceipts,
  inventoryCounts,
  inventoryCountItems,
  fulfillments,
  fulfillmentHistory,
  adminLogs,
  roles,
  permissions,
  rolePermissions,
  staffProfiles,
  userRoles,
  tasks,
  taskHistory,
  storeSettings,
  guestCarts,
  guestCartItems,
  adminLogCleanups,
  settingsHistory,
} from "@/db/schema"
import { hashPassword } from "@/app/feature/auth/password"
import { seedRbac } from "./rbac-seed"
import { seedFoundation } from "./foundation"
import { cleanupCategories } from "./category-cleanup"
import { applyCategoryImageFallback, isValidCategoryImage } from "./category-image-fallback"
import { resetDemoActivity, seedActivity } from "./activity-seed"
import { catalogBrands, catalogCategories, catalogProducts, catalogTags } from "./catalog-data"
import { productImages } from "./product-images"

faker.seed(20261206)

const START = new Date("2026-11-30T00:00:00.000Z")
function day(n: number, h = 12, m = 0) {
  return new Date(START.getTime() + n * 86400000 + h * 3600000 + m * 60000)
}

const LEGACY_DEMO_CATEGORIES = [
  "smartphones",
  "tablets",
  "wearables",
  "laptops",
  "desktops",
  "monitors",
  "audio",
  "charging",
  "input-devices",
  "storage-devices",
  "bags-cases",
  "menswear",
  "womenswear",
  "footwear",
  "fiction",
  "education",
  "stationery",
  "consoles",
  "games",
  "gaming-gear",
  "kitchen",
  "home-appliances",
  "smart-home",
]
const LEGACY_DEMO_PRODUCT_RE = new RegExp(
  `^(${LEGACY_DEMO_CATEGORIES.join("|")})-\\d{2}$`
)

/**
 * Idempotent catalog seed. It only creates/updates the 100 curated catalog
 * records and their media, variants, categories and tags. Customer accounts,
 * orders, reviews, carts and manually created products are never deleted.
 * Legacy generated demo products are archived (not removed) so their order
 * history stays intact.
 */
export async function seedCatalog() {
  console.log("CATALOG SEED STARTING")

  const cleanup = await cleanupCategories()
  console.log(
    `CATEGORY CLEANUP: ${cleanup.merged.length} merged, ${cleanup.removed.length} removed, ` +
      `${cleanup.retained} retained, ${cleanup.skipped.length} skipped`
  )

  if (catalogProducts.length !== 100) {
    throw new Error(`Expected exactly 100 curated products, got ${catalogProducts.length}`)
  }
  for (const product of catalogProducts) {
    if (!productImages[product.slug]?.length) {
      throw new Error(`Product ${product.slug} has no verified image`)
    }
  }

  const now = new Date()

  // ---- Brands -----------------------------------------------------------
  const usedBrandNames = new Set(catalogProducts.map((p) => p.brand))
  const brandRows = await db.select().from(brands)
  const brandIdByName = new Map(brandRows.map((b) => [b.name, b.id]))
  const brandIdBySlug = new Map(brandRows.map((b) => [b.slug, b.id]))

  for (const brand of catalogBrands) {
    if (!usedBrandNames.has(brand.name)) continue
    const bySlug = brandIdBySlug.get(brand.slug)
    const byName = brandIdByName.get(brand.name)
    const id = bySlug ?? byName

    if (!id) {
      const [created] = await db
        .insert(brands)
        .values({
          name: brand.name,
          slug: brand.slug,
          description: brand.description,
          website: brand.website,
          isActive: true,
        })
        .returning({ id: brands.id })
      brandIdByName.set(brand.name, created.id)
      brandIdBySlug.set(brand.slug, created.id)
      continue
    }

    const patch: Record<string, unknown> = {
      name: brand.name,
      description: brand.description,
      website: brand.website,
      isActive: true,
    }
    if (!bySlug) patch.slug = brand.slug
    await db.update(brands).set(patch).where(eq(brands.id, id))
    brandIdByName.set(brand.name, id)
    brandIdBySlug.set(brand.slug, id)
  }

  // ---- Categories -------------------------------------------------------
  const usedCategorySlugs = new Set<string>()
  const categoryBySlug = new Map(catalogCategories.map((c) => [c.slug, c]))
  for (const product of catalogProducts) {
    usedCategorySlugs.add(product.category)
    let slug: string | null = categoryBySlug.get(product.category)?.parentSlug ?? null
    while (slug) {
      usedCategorySlugs.add(slug)
      slug = categoryBySlug.get(slug)?.parentSlug ?? null
    }
  }

  const categoryRows = await db.select().from(categories)
  const categoryIdBySlug = new Map(categoryRows.map((c) => [c.slug, c.id]))
  const categoryRowBySlug = new Map(categoryRows.map((c) => [c.slug, c]))

  for (const category of catalogCategories) {
    const existingId = categoryIdBySlug.get(category.slug)
    const existingRow = categoryRowBySlug.get(category.slug)
    const parentId = category.parentSlug
      ? categoryIdBySlug.get(category.parentSlug) ?? null
      : null
    const isActive = usedCategorySlugs.has(category.slug)

    // Preserve an existing valid category image; never overwrite it with a
    // missing/placeholder catalog image.
    const nextImage = isValidCategoryImage(category.image)
      ? category.image
      : isValidCategoryImage(existingRow?.image)
      ? existingRow!.image
      : null

    if (existingId) {
      await db
        .update(categories)
        .set({
          name: category.name,
          parentId,
          image: nextImage,
          description: category.description,
          sortOrder: category.sortOrder,
          isActive,
        })
        .where(eq(categories.id, existingId))
    } else {
      const [created] = await db
        .insert(categories)
        .values({
          name: category.name,
          slug: category.slug,
          parentId,
          image: nextImage,
          description: category.description,
          sortOrder: category.sortOrder,
          isActive,
        })
        .returning({ id: categories.id })
      categoryIdBySlug.set(category.slug, created.id)
    }
  }

  // ---- Tags -------------------------------------------------------------
  const usedTagNames = new Set(catalogProducts.flatMap((p) => p.tags))
  const tagRows = await db.select().from(tags)
  const tagIdByName = new Map(tagRows.map((t) => [t.name, t.id]))
  const tagSlugs = new Set(tagRows.map((t) => t.slug))
  let tagCounter = 0

  for (const name of usedTagNames) {
    if (tagIdByName.has(name)) continue
    let slug = `seed-tag-${++tagCounter}`
    while (tagSlugs.has(slug)) slug = `seed-tag-${++tagCounter}`
    const [created] = await db.insert(tags).values({ name, slug }).returning({ id: tags.id })
    tagIdByName.set(name, created.id)
    tagSlugs.add(slug)
  }

  // ---- Products ---------------------------------------------------------
  const existingProducts = await db.select().from(products)
  const productBySlug = new Map(existingProducts.map((p) => [p.slug, p]))
  const seeded: { product: (typeof catalogProducts)[number]; id: number }[] = []

  for (const product of catalogProducts) {
    const existing = productBySlug.get(product.slug)
    const values = {
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      brand: product.brand,
      brandId: brandIdByName.get(product.brand) ?? null,
      description: product.description,
      shortDescription: product.shortDescription,
      price: product.price,
      discount: product.discount,
      stock: product.stock,
      rating: 0,
      ratingCount: 0,
      status: product.status,
      isFeatured: product.isFeatured,
      seoTitle: product.name,
      seoDescription: product.shortDescription,
      publishedAt:
        product.status === "active" ? existing?.publishedAt ?? now : existing?.publishedAt ?? null,
    }

    if (existing) {
      await db.update(products).set(values).where(eq(products.id, existing.id))
      seeded.push({ product, id: existing.id })
    } else {
      const [created] = await db.insert(products).values(values).returning({ id: products.id })
      seeded.push({ product, id: created.id })
    }
  }

  // ---- Media, categories, tags and variants -----------------------------
  const mediaRows = await db.select().from(media)
  const mediaIdByUrl = new Map(mediaRows.map((m) => [m.url, m.id]))

  for (const { product, id: productId } of seeded) {
    await db.delete(productMedia).where(eq(productMedia.productId, productId))
    const images = productImages[product.slug]
    for (let index = 0; index < images.length; index++) {
      const image = images[index]
      let mediaId = mediaIdByUrl.get(image.url)
      if (!mediaId) {
        const filename = image.path.split("/").pop() ?? `${product.slug}-${index + 1}.jpg`
        const [created] = await db
          .insert(media)
          .values({
            filename,
            originalName: filename,
            mediaType: "product_image" as const,
            path: image.path,
            url: image.url,
          })
          .returning({ id: media.id })
        mediaId = created.id
        mediaIdByUrl.set(image.url, mediaId)
      }
      await db.insert(productMedia).values({
        productId,
        mediaId,
        sortOrder: index,
        isPrimary: index === 0,
      })
    }

    await db.delete(productCategories).where(eq(productCategories.productId, productId))
    const categoryId = categoryIdBySlug.get(product.category)
    if (!categoryId) throw new Error(`Unknown category ${product.category}`)
    await db.insert(productCategories).values({ productId, categoryId })

    await db.delete(productTags).where(eq(productTags.productId, productId))
    for (const tagName of product.tags) {
      const tagId = tagIdByName.get(tagName)
      if (tagId) await db.insert(productTags).values({ productId, tagId })
    }

    const wantedVariantSkus = new Set<string>()
    for (const variant of product.variants ?? []) {
      const sku = `${product.sku}-${variant.suffix}`
      wantedVariantSkus.add(sku)
      await db
        .insert(productVariants)
        .values({
          productId,
          sku,
          color: variant.color ?? null,
          size: variant.size ?? null,
          price: variant.price ?? product.price,
          stock: variant.stock ?? 0,
          isActive: true,
          imageUrl: null,
        })
        .onConflictDoUpdate({
          target: productVariants.sku,
          set: {
            productId,
            color: variant.color ?? null,
            size: variant.size ?? null,
            price: variant.price ?? product.price,
            stock: variant.stock ?? 0,
            isActive: true,
          },
        })
    }

    const currentVariants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
    for (const variant of currentVariants) {
      if (variant.sku && !wantedVariantSkus.has(variant.sku)) {
        await db
          .update(productVariants)
          .set({ isActive: false })
          .where(eq(productVariants.id, variant.id))
      }
    }
  }

  // ---- Category image fallback -----------------------------------------
  const fallbackReport = await applyCategoryImageFallback()
  console.log(
    `CATEGORY IMAGE FALLBACK: ${fallbackReport.updated} updated, ` +
      `${fallbackReport.skipped} preserved, ${fallbackReport.withoutImage} without image`
  )

  // ---- Archive legacy generated demo products (preserve their orders) ----
  const seededIds = new Set(seeded.map((s) => s.id))
  const legacyIds = existingProducts
    .filter(
      (product) =>
        !seededIds.has(product.id) &&
        product.status !== "archived" &&
        LEGACY_DEMO_PRODUCT_RE.test(product.slug)
    )
    .map((product) => product.id)

  for (let i = 0; i < legacyIds.length; i += 100) {
    await db
      .update(products)
      .set({ status: "archived" })
      .where(inArray(products.id, legacyIds.slice(i, i + 100)))
  }

  // ---- Queue recommendation regeneration --------------------------------
  await db
    .insert(productRecommendationDirty)
    .values(seeded.map(({ id }) => ({ productId: id, reason: "catalog-seed", requestedAt: now })))
    .onConflictDoUpdate({
      target: productRecommendationDirty.productId,
      set: { reason: "catalog-seed", requestedAt: now },
    })

  console.log(
    `CATALOG SEED COMPLETED: ${seeded.length} products, ${seeded.reduce(
      (sum, { product }) => sum + productImages[product.slug].length,
      0
    )} images, ${legacyIds.length} legacy demo products archived`
  )
}


export async function runSeed() {
  const args = process.argv.slice(2)

  if (args.includes("--reset-activity")) {
    const reset = await resetDemoActivity()
    console.log(`DEMO ACTIVITY RESET: ${JSON.stringify(reset)}`)
    return
  }

  if (args.includes("--activity")) {
    await seedActivity({ force: args.includes("--force") })
    return
  }

  if (args.includes("--catalog")) {
    await seedCatalog()
    return
  }

  await seedFoundation()
  await seedCatalog()
  await seedActivity({ force: true })
}


