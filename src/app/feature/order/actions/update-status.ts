"use server"

import { revalidatePath } from "next/cache"

import { requireAnyPermission } from "@/app/feature/auth/auth"

import { orderStatusRequirement } from "../permissions"
import { updateOrderStatusSchema } from "../schema"
import {
  updateOrderStatusService,
  type OrderMutationResult,
} from "../service"

export async function updateOrderStatusAction(
  _prevState: OrderMutationResult,
  formData: FormData
): Promise<OrderMutationResult> {
  const requestedStatus = String(formData.get("status") ?? "")

  /*
   * The requirement comes from the shared table the admin UI also renders
   * from, so an offered transition is always an accepted transition.
   */
  const admin = await requireAnyPermission([
    ...orderStatusRequirement(requestedStatus),
  ])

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
