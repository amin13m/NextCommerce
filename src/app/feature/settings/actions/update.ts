"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { updateSettingsSection } from "../service"
import type { SettingsActionState } from "../types"

export async function updateSettingsAction(
  _prevState: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const actor = await requirePermission("settings.manage")
  const section = String(formData.get("section") ?? "")

  const result = await updateSettingsSection(section, formData, actor)

  if (result.success) {
    revalidatePath("/admin/settings")
    revalidatePath(`/admin/settings/${section}`)
    revalidatePath("/admin/inventory")
    revalidatePath("/admin")
    revalidatePath("/checkout")
    revalidatePath("/payment")
  }

  return result
}
