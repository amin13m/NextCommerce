"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"
import { addressIdSchema } from "../schema"
import { setDefaultAddress } from "../service"
import type { ProfileActionState } from "../types"

export async function setDefaultAddressAction(
  addressId: number
): Promise<ProfileActionState> {
  const user = await requireUser()
  const parsed = addressIdSchema.safeParse(addressId)

  if (!parsed.success) {
    return { success: false, message: "شناسه آدرس معتبر نیست." }
  }

  const result = await setDefaultAddress(user.id, parsed.data)

  if (result.success) {
    revalidatePath("/profile")
    revalidatePath("/dashboard")
  }

  return result
}
