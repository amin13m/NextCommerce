"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"

import { notificationIdSchema } from "../schema"
import {
  markAllCustomerNotificationsRead,
  markCustomerNotificationRead,
} from "../customer-service"
import type { NotificationActionState } from "../types"

function revalidateCustomerSurfaces() {
  revalidatePath("/", "layout")
  revalidatePath("/notifications")
}

export async function markCustomerNotificationReadAction(
  notificationId: number
): Promise<NotificationActionState> {
  const user = await requireUser()
  const parsed = notificationIdSchema.safeParse({ notificationId })

  if (!parsed.success) {
    return { success: false, message: "شناسه اعلان معتبر نیست." }
  }

  const ok = await markCustomerNotificationRead(
    user.id,
    parsed.data.notificationId
  )

  if (ok) revalidateCustomerSurfaces()

  return ok
    ? { success: true, message: "اعلان خوانده شد." }
    : { success: false, message: "اعلان پیدا نشد." }
}

export async function markCustomerNotificationReadFormAction(
  formData: FormData
): Promise<void> {
  const user = await requireUser()
  const parsed = notificationIdSchema.safeParse({
    notificationId: formData.get("notificationId"),
  })

  if (!parsed.success) return

  const ok = await markCustomerNotificationRead(
    user.id,
    parsed.data.notificationId
  )

  if (ok) revalidateCustomerSurfaces()
}

export async function markAllCustomerNotificationsReadAction(): Promise<NotificationActionState> {
  const user = await requireUser()
  const count = await markAllCustomerNotificationsRead(user.id)

  revalidateCustomerSurfaces()

  return {
    success: true,
    message:
      count > 0
        ? `${count.toLocaleString("fa-IR")} اعلان خوانده شد.`
        : "اعلان خوانده‌نشده‌ای وجود ندارد.",
  }
}

export async function markAllCustomerNotificationsReadFormAction(): Promise<void> {
  const user = await requireUser()
  const count = await markAllCustomerNotificationsRead(user.id)

  if (count > 0) revalidateCustomerSurfaces()
}
