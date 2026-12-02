"use server"

import { revalidatePath } from "next/cache"

import { requireAdmin } from "@/app/feature/auth/auth"

import { setCustomerActiveService } from "../service"
import type { CustomerMutationResult } from "../types"

export async function setCustomerActiveAction(
  id: number,
  isActive: boolean
): Promise<CustomerMutationResult> {
  const admin = await requireAdmin()

  const result = await setCustomerActiveService(
    { id, isActive },
    admin.id
  )

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/customers")
    revalidatePath(`/admin/customers/${id}`)
  }

  return result
}
