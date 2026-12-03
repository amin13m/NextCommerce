"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"

import { confirmCustomerOrderReceipt } from "../customer-service"
import type { PlaceOrderResult } from "../types"

export async function confirmReceiptAction(
  orderId: number
): Promise<PlaceOrderResult> {
  const user = await requireUser(`/orders/${orderId}`)
  const result = await confirmCustomerOrderReceipt(user.id, orderId)

  if (result.success) {
    revalidatePath("/orders")
    revalidatePath(`/orders/${orderId}`)
    revalidatePath("/dashboard")
  }

  return result
}
