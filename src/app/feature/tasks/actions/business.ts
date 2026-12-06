"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/app/feature/auth/auth"

import { runTaskBusinessOperation } from "../business-service"
import { taskBusinessActionSchema } from "../schema"
import type { TaskActionState } from "../types"

function revalidateTask(taskId: number) {
  revalidatePath("/admin")
  revalidatePath("/admin/tasks")
  revalidatePath(`/admin/tasks/${taskId}`)
  revalidatePath("/admin/notifications")
}

/**
 * Thin transport wrapper. Entity resolution, authorization and the
 * operation/completion boundary live in `business-service`, which never trusts
 * a submitted entity id without matching it to the task.
 */
export async function runTaskBusinessAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requireAdmin()

  const parsed = taskBusinessActionSchema.safeParse({
    taskId: formData.get("taskId"),
    orderId: formData.get("orderId") || undefined,
    paymentId: formData.get("paymentId") || undefined,
    fulfillmentId: formData.get("fulfillmentId") || undefined,
    receiptId: formData.get("receiptId") || undefined,
    courierId: formData.get("courierId") || undefined,
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات ارسالی معتبر نیست.",
    }
  }

  const result = await runTaskBusinessOperation(actor, parsed.data.taskId, {
    orderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId,
    fulfillmentId: parsed.data.fulfillmentId,
    receiptId: parsed.data.receiptId,
    courierId: parsed.data.courierId,
    note: parsed.data.note,
  })

  revalidateTask(parsed.data.taskId)

  return result
}
