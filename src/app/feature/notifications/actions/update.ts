"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { notificationIdSchema } from "../schema"
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "../service"
import type { NotificationActionState } from "../types"

export async function markNotificationReadAction(
  _prevState: NotificationActionState,
  formData: FormData
): Promise<NotificationActionState> {
  const user = await requirePermission("notifications.view")

  const parsed = notificationIdSchema.safeParse({
    notificationId: formData.get("notificationId"),
  })

  if (!parsed.success) {
    return { success: false, message: "شناسه اعلان معتبر نیست." }
  }

  const ok = await markNotificationRead(user, parsed.data.notificationId)

  if (ok) {
    revalidatePath("/admin")
    revalidatePath("/admin/notifications")
  }

  return ok
    ? { success: true, message: "اعلان به‌عنوان خوانده‌شده ثبت شد." }
    : { success: false, message: "اعلان پیدا نشد یا به شما تعلق ندارد." }
}

/**
 * Client-callable variant used by the header dropdown. Reuses the same
 * authorization and ownership checks as the form action above.
 */
export async function markNotificationReadByIdAction(
  notificationId: number
): Promise<NotificationActionState> {
  const formData = new FormData()
  formData.set("notificationId", String(notificationId))

  return markNotificationReadAction({ success: false }, formData)
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionState> {
  const user = await requirePermission("notifications.view")
  const count = await markAllNotificationsRead(user)

  revalidatePath("/admin")
  revalidatePath("/admin/notifications")

  return {
    success: true,
    message:
      count > 0
        ? `${count.toLocaleString("fa-IR")} اعلان خوانده شد.`
        : "اعلان خوانده‌نشده‌ای وجود ندارد.",
  }
}

/* Form-compatible wrappers for progressive enhancement (no client state). */
export async function markNotificationReadFormAction(
  formData: FormData
): Promise<void> {
  const user = await requirePermission("notifications.view")
  const parsed = notificationIdSchema.safeParse({
    notificationId: formData.get("notificationId"),
  })

  if (!parsed.success) return

  const ok = await markNotificationRead(user, parsed.data.notificationId)

  if (ok) {
    revalidatePath("/admin")
    revalidatePath("/admin/notifications")
  }
}

export async function markAllNotificationsReadFormAction(): Promise<void> {
  const user = await requirePermission("notifications.view")
  const count = await markAllNotificationsRead(user)

  if (count > 0) {
    revalidatePath("/admin")
    revalidatePath("/admin/notifications")
  }
}
