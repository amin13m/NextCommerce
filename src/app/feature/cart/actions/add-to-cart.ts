"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { getOrCreateGuestCartToken } from "../guest"
import { addToCart, addToGuestCart } from "../service"
import type { CartActionResult } from "../types"

export async function addToCartAction(input: {
  productId: number
  variantId?: number | null
  quantity?: number
}): Promise<CartActionResult> {
  const user = await getCurrentUser()

  const result = user
    ? await addToCart(user.id, input)
    : await addToGuestCart(await getOrCreateGuestCartToken(), input)

  if (result.success) {
    revalidatePath("/cart")
    revalidatePath("/checkout")
    revalidatePath("/", "layout")
  }

  return result
}
