"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/app/feature/auth/auth"

import { refundPayment } from "../service"
import type { PaymentActionState } from "../types"

export async function refundPaymentAction(
  paymentId: number
): Promise<PaymentActionState> {
  const admin = await requireAdmin()
  const result = await refundPayment(paymentId, admin.id)

  if (result.success) {
    revalidatePath("/admin/payments")
    revalidatePath(`/admin/payments/${paymentId}`)
    revalidatePath("/admin/orders")
    revalidatePath("/", "layout")
  }

  return result
}
