"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/app/feature/auth/auth"

import { updateOrderStatusSchema } from "../schema"
import {
  updateOrderStatusService,
  type OrderMutationResult,
} from "../service"

export async function updateOrderStatusAction(
  _prevState: OrderMutationResult,
  formData: FormData
): Promise<OrderMutationResult> {
  const admin = await requireAdmin()

  const parsed = updateOrderStatusSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات ارسال‌شده معتبر نیست.",
    }
  }

  const result = await updateOrderStatusService(parsed.data, admin.id)

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/orders")
    revalidatePath(`/admin/orders/${parsed.data.orderId}`)
  }

  return result
}
