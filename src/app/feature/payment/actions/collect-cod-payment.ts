"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { collectCodPayment } from "../service"
import type { PaymentActionState } from "../types"

export async function collectCodPaymentAction(
  paymentId: number,
  note?: string
): Promise<PaymentActionState> {
  const admin = await requirePermission("payments.collect")
  const result = await collectCodPayment(paymentId, admin.id, note)

  if (result.success) {
    revalidatePath("/admin/orders")
    revalidatePath("/admin/payments")
    revalidatePath(`/admin/payments/${paymentId}`)
    revalidatePath("/", "layout")
  }

  return result
}
