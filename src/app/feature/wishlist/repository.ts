import { and, eq, isNull } from "drizzle-orm"

import { db } from "@/db"
import { products, wishlist } from "@/db/schema"
import type { WishlistItem } from "./types"

export async function getWishlistRepository(
  userId: number
): Promise<WishlistItem[]> {
  const rows = await db.query.wishlist.findMany({
    where: eq(wishlist.userId, userId),
    with: {
      product: {
        with: {
          productMedia: {
            with: {
              media: true,
            },
          },
        },
      },
    },
  })

  return rows
    .filter((row) => Boolean(row.product))
    .map((row) => {
      const product = row.product
      const media = (product.productMedia ?? []).map((item) => ({
        id: item.media.id,
        url: item.media.url,
        filename: item.media.filename,
        originalName: item.media.originalName,
        sortOrder: item.sortOrder,
        isPrimary: item.isPrimary,
      }))

      media.sort((a, b) => a.sortOrder - b.sortOrder)

      return {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        brand: product.brand,
        price: product.price,
        discount: product.discount,
        rating: product.rating,
        ratingCount: product.ratingCount,
        shortDescription: product.shortDescription,
        status: product.status,
        isDeleted: Boolean(product.deletedAt),
        media,
      }
    })
}

export async function getWishlistProductIdsRepository(
  userId: number
): Promise<number[]> {
  const rows = await db
    .select({ productId: wishlist.productId })
    .from(wishlist)
    .where(eq(wishlist.userId, userId))

  return rows.map((row) => row.productId)
}

export async function getWishlistCountRepository(
  userId: number
): Promise<number> {
  const rows = await db
    .select({ productId: wishlist.productId })
    .from(wishlist)
    .where(eq(wishlist.userId, userId))

  return rows.length
}

export async function findWishlistItemRepository(
  userId: number,
  productId: number
) {
  const rows = await db
    .select({ productId: wishlist.productId })
    .from(wishlist)
    .where(
      and(eq(wishlist.userId, userId), eq(wishlist.productId, productId))
    )
    .limit(1)

  return rows[0] ?? null
}

export async function getWishlistProductRepository(productId: number) {
  const rows = await db
    .select({
      id: products.id,
      status: products.status,
      deletedAt: products.deletedAt,
    })
    .from(products)
    .where(and(eq(products.id, productId), isNull(products.deletedAt)))
    .limit(1)

  return rows[0] ?? null
}

export async function addWishlistRepository(
  userId: number,
  productId: number
) {
  await db
    .insert(wishlist)
    .values({ userId, productId })
    .onConflictDoNothing()
}

export async function removeWishlistRepository(
  userId: number,
  productId: number
) {
  await db
    .delete(wishlist)
    .where(
      and(eq(wishlist.userId, userId), eq(wishlist.productId, productId))
    )
}
