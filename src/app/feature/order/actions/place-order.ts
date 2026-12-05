"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { requireUser } from "@/app/feature/auth/auth"
import { placeOrder } from "../customer-service"

export type PlaceOrderState = {
  success: boolean
  message?: string
}

export async function placeOrderAction(
  _prevState: PlaceOrderState,
  formData: FormData
): Promise<PlaceOrderState> {
  const user = await requireUser()

  const result = await placeOrder(user.id, {
    addressId: formData.get("addressId"),
    paymentMethod: formData.get("paymentMethod"),
    couponCode: formData.get("couponCode") || undefined,
  })

  if (!result.success) {
    if (result.redirectTo) {
      redirect(result.redirectTo)
    }

    return { success: false, message: result.message }
  }

  revalidatePath("/orders")
  revalidatePath("/dashboard")
  revalidatePath("/cart")
  revalidatePath("/", "layout")

  redirect(result.redirectTo ?? `/orders/${result.orderId}`)
}
