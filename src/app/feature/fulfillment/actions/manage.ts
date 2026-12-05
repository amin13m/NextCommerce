"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  advanceFulfillmentService,
  assignFulfillmentService,
  courierTransitionService,
  ensureFulfillment,
} from "../service"
import type { FulfillmentMutationResult } from "../types"

function revalidateFulfillment(fulfillmentId?: number) {
  revalidatePath("/admin")
  revalidatePath("/admin/fulfillment")
  revalidatePath("/admin/courier")
  revalidatePath("/admin/orders")
  revalidatePath("/admin/inventory")

  if (fulfillmentId) {
    revalidatePath(`/admin/fulfillment/${fulfillmentId}`)
    revalidatePath(`/admin/courier/${fulfillmentId}`)
  }
}

export async function assignFulfillmentAction(
  _prevState: FulfillmentMutationResult,
  formData: FormData
): Promise<FulfillmentMutationResult> {
  const actor = await requirePermission("fulfillment.assign")

  const result = await assignFulfillmentService(
    {
      fulfillmentId: formData.get("fulfillmentId"),
      warehouseId: formData.get("warehouseId") || undefined,
      assignedUserId: formData.get("assignedUserId") || undefined,
      courierId: formData.get("courierId") || undefined,
      courierName: formData.get("courierName") || undefined,
      courierPhone: formData.get("courierPhone") || undefined,
      trackingCode: formData.get("trackingCode") || undefined,
      note: formData.get("note") || undefined,
    },
    actor.id
  )

  if (result.success) revalidateFulfillment(result.fulfillmentId)

  return result
}

export async function advanceFulfillmentAction(
  _prevState: FulfillmentMutationResult,
  formData: FormData
): Promise<FulfillmentMutationResult> {
  const actor = await requirePermission("fulfillment.manage")

  const result = await advanceFulfillmentService(
    {
      fulfillmentId: formData.get("fulfillmentId"),
      status: formData.get("status"),
      note: formData.get("note") || undefined,
      failureReason: formData.get("failureReason") || undefined,
      exceptionNote: formData.get("exceptionNote") || undefined,
      proofOfDelivery: formData.get("proofOfDelivery") || undefined,
      trackingCode: formData.get("trackingCode") || undefined,
    },
    actor.id
  )

  if (result.success) revalidateFulfillment(result.fulfillmentId)

  return result
}

export async function ensureFulfillmentAction(
  _prevState: FulfillmentMutationResult,
  formData: FormData
): Promise<FulfillmentMutationResult> {
  const actor = await requirePermission("fulfillment.assign")
  const orderId = Number(formData.get("orderId"))

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { success: false, message: "شناسه سفارش معتبر نیست." }
  }

  try {
    const result = await ensureFulfillment(orderId, actor.id)

    if (!result) {
      return { success: false, message: "سفارش موردنظر پیدا نشد." }
    }

    revalidateFulfillment(result.id)

    return {
      success: true,
      message: "رکورد آماده‌سازی سفارش ایجاد یا بازیابی شد.",
      fulfillmentId: result.id,
    }
  } catch (error) {
    console.error("[ensureFulfillmentAction]", error)
    return { success: false, message: "ایجاد رکورد آماده‌سازی ناموفق بود." }
  }
}

export async function courierTransitionAction(
  _prevState: FulfillmentMutationResult,
  formData: FormData
): Promise<FulfillmentMutationResult> {
  const actor = await requirePermission("courier.update")

  const result = await courierTransitionService(
    {
      fulfillmentId: formData.get("fulfillmentId"),
      status: formData.get("status"),
      note: formData.get("note") || undefined,
      failureReason: formData.get("failureReason") || undefined,
      proofOfDelivery: formData.get("proofOfDelivery") || undefined,
    },
    actor.id
  )

  if (result.success) revalidateFulfillment(result.fulfillmentId)

  return result
}
