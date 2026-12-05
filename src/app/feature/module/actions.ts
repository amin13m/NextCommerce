"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { isModuleId } from "./defaults"
import { setModuleEnabled } from "./service"
import type { ModuleMutationResult } from "./types"

export async function setModuleEnabledAction(
  id: string,
  enabled: boolean
): Promise<ModuleMutationResult> {
  const actor = await requirePermission("modules.manage")

  if (!isModuleId(id)) {
    return { success: false, message: "ماژول معتبر نیست." }
  }

  const result = await setModuleEnabled(id, enabled, actor)

  if (result.success) {
    revalidatePath("/admin/modules")
    revalidatePath("/admin")
    revalidatePath("/")
  }

  return result
}
