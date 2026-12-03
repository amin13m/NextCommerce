"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { updateProfile } from "../service"
import type { ProfileActionState } from "../types"

export async function updateProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const user = await requireUser()

  const result = await updateProfile(user.id, {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  })

  if (result.success) {
    revalidatePath("/profile")
    revalidatePath("/dashboard")
    revalidatePath("/", "layout")
  }

  return result
}
