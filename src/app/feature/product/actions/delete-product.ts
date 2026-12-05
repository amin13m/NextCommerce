"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { deleteProductService } from "../service"
import type { ProductMutationResult } from "../types"

export async function deleteProductAction(
  id: number
): Promise<ProductMutationResult> {
  const admin = await requirePermission("products.delete")

  const result = await deleteProductService(id, admin.id)

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/products")
    revalidatePath(`/admin/products/${id}/edit`)
  }

  return result
}
