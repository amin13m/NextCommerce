"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { readGuestCartToken } from "../guest"
import { clearCart, clearGuestCart } from "../service"
import type { CartActionResult } from "../types"

export async function clearCartAction(): Promise<CartActionResult> {
  const user = await getCurrentUser()

  let result: CartActionResult

  if (user) {
    result = await clearCart(user.id)
  } else {
    const token = await readGuestCartToken()

    result = token
      ? await clearGuestCart(token)
      : { success: true, count: 0 }
  }

  revalidatePath("/cart")
  revalidatePath("/checkout")
  revalidatePath("/", "layout")

  return result
}
