import {
  addWishlistRepository,
  findWishlistItemRepository,
  getWishlistCountRepository,
  getWishlistProductIdsRepository,
  getWishlistProductRepository,
  getWishlistRepository,
  removeWishlistRepository,
} from "./repository"
import type { WishlistActionResult, WishlistItem } from "./types"

export async function getWishlist(userId: number): Promise<WishlistItem[]> {
  return getWishlistRepository(userId)
}

export async function getWishlistProductIds(userId: number): Promise<number[]> {
  return getWishlistProductIdsRepository(userId)
}

export async function getWishlistCount(userId: number): Promise<number> {
  return getWishlistCountRepository(userId)
}

export async function isWishlisted(
  userId: number,
  productId: number
): Promise<boolean> {
  return Boolean(await findWishlistItemRepository(userId, productId))
}

export async function toggleWishlist(
  userId: number,
  productId: number
): Promise<WishlistActionResult> {
  const product = await getWishlistProductRepository(productId)

  if (!product) {
    return { success: false, message: "محصول موردنظر پیدا نشد." }
  }

  if (product.status !== "active") {
    return {
      success: false,
      message: "این محصول در حال حاضر قابل افزودن به علاقه‌مندی‌ها نیست.",
    }
  }

  const existing = await findWishlistItemRepository(userId, productId)

  if (existing) {
    await removeWishlistRepository(userId, productId)
    return { success: true, wishlisted: false }
  }

  await addWishlistRepository(userId, productId)
  return { success: true, wishlisted: true }
}

export async function removeFromWishlist(
  userId: number,
  productId: number
): Promise<WishlistActionResult> {
  await removeWishlistRepository(userId, productId)
  return { success: true, wishlisted: false }
}
