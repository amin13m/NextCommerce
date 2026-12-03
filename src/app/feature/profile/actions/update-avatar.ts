"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { updateAvatar } from "../service"
import type { ProfileActionState } from "../types"

export async function updateAvatarAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const user = await requireUser("/profile")

  const result = await updateAvatar(user.id, formData.get("avatar"))

  if (result.success) {
    revalidatePath("/profile")
    revalidatePath("/dashboard")
    revalidatePath("/", "layout")
  }

  return result
}
