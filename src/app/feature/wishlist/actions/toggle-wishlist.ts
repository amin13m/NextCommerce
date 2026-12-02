"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { wishlistProductIdSchema } from "../schema"
import { toggleWishlist } from "../service"
import type { WishlistActionResult } from "../types"

export async function toggleWishlistAction(
  productId: number
): Promise<WishlistActionResult> {
  const user = await getCurrentUser()

  if (!user) {
    return {
      success: false,
      requiresAuth: true,
      message: "برای استفاده از علاقه‌مندی‌ها وارد حساب خود شوید.",
    }
  }

  const parsed = wishlistProductIdSchema.safeParse(productId)

  if (!parsed.success) {
    return { success: false, message: "شناسه محصول معتبر نیست." }
  }

  const result = await toggleWishlist(user.id, parsed.data)

  if (result.success) {
    revalidatePath("/wishlist")
    revalidatePath("/", "layout")
  }

  return result
}
