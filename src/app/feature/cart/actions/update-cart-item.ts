"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { readGuestCartToken } from "../guest"
import { updateCartItemQuantity, updateGuestCartItemQuantity } from "../service"
import type { CartActionResult } from "../types"

export async function updateCartItemAction(input: {
  itemId: number
  quantity: number
}): Promise<CartActionResult> {
  const user = await getCurrentUser()

  let result: CartActionResult

  if (user) {
    result = await updateCartItemQuantity(user.id, input)
  } else {
    const token = await readGuestCartToken()

    result = token
      ? await updateGuestCartItemQuantity(token, input)
      : { success: false, message: "سبد خرید شما پیدا نشد." }
  }

  if (result.success) {
    revalidatePath("/cart")
    revalidatePath("/checkout")
    revalidatePath("/", "layout")
  }

  return result
}
