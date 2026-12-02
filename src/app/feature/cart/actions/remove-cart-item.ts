"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { readGuestCartToken } from "../guest"
import { removeCartItem, removeGuestCartItem } from "../service"
import type { CartActionResult } from "../types"

export async function removeCartItemAction(
  itemId: number
): Promise<CartActionResult> {
  const user = await getCurrentUser()

  let result: CartActionResult

  if (user) {
    result = await removeCartItem(user.id, itemId)
  } else {
    const token = await readGuestCartToken()

    result = token
      ? await removeGuestCartItem(token, itemId)
      : { success: false, message: "سبد خرید شما پیدا نشد." }
  }

  if (result.success) {
    revalidatePath("/cart")
    revalidatePath("/checkout")
    revalidatePath("/", "layout")
  }

  return result
}
