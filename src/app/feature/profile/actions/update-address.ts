"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { addressIdSchema } from "../schema"
import { updateAddress } from "../service"
import type { ProfileActionState } from "../types"

export async function updateAddressAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const user = await requireUser()

  const id = addressIdSchema.safeParse(formData.get("addressId"))

  if (!id.success) {
    return { success: false, message: "شناسه آدرس معتبر نیست." }
  }

  const result = await updateAddress(user.id, id.data, {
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
