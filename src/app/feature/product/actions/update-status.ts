"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { updateProductStatusService } from "../service"
import type { ProductMutationResult } from "../types"

export async function updateProductStatusAction(
  id: number,
  status: "draft" | "active" | "archived"
): Promise<ProductMutationResult> {
  const admin = await requirePermission("products.update")

  const result = await updateProductStatusService(
    { id, status },
    admin.id
  )

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/products")
    revalidatePath(`/admin/products/${id}/edit`)
  }

  return result
}
