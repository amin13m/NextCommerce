"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { removeAvatar } from "../service"
import type { ProfileActionState } from "../types"

export async function removeAvatarAction(): Promise<ProfileActionState> {
  const user = await requireUser("/profile")

  const result = await removeAvatar(user.id)

  if (result.success) {
    revalidatePath("/profile")
    revalidatePath("/dashboard")
    revalidatePath("/", "layout")
  }

  return result
}
