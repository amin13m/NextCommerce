"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { createAddress } from "../service"
import type { ProfileActionState } from "../types"

export async function createAddressAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const user = await requireUser()

  const result = await createAddress(user.id, {
    city: String(formData.get("city") ?? ""),
    street: String(formData.get("street") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    isDefault: formData.get("isDefault") === "on",
  })

  if (result.success) {
    revalidatePath("/profile")
    revalidatePath("/dashboard")
  }

  return result
}
