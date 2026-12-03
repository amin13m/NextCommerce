"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/app/feature/auth/auth"

import { collectCodPayment } from "../service"
import type { PaymentActionState } from "../types"

export async function collectCodPaymentAction(
  paymentId: number,
  note?: string
): Promise<PaymentActionState> {
  const admin = await requireAdmin()
  const result = await collectCodPayment(paymentId, admin.id, note)

  if (result.success) {
    revalidatePath("/admin/orders")
    revalidatePath("/admin/payments")
    revalidatePath(`/admin/payments/${paymentId}`)
    revalidatePath("/", "layout")
  }

  return result
}
