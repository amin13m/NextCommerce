"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"

import { cancelCustomerOrder } from "../customer-service"
import type { PlaceOrderResult } from "../types"

export async function cancelOrderAction(
  orderId: number
): Promise<PlaceOrderResult> {
  const user = await requireUser(`/orders/${orderId}`)
  const result = await cancelCustomerOrder(user.id, orderId)

  if (result.success) {
    revalidatePath("/orders")
    revalidatePath(`/orders/${orderId}`)
    revalidatePath("/dashboard")
    revalidatePath("/", "layout")
  }

  return result
}
