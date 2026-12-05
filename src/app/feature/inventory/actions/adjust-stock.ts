"use server"

import { revalidatePath } from "next/cache"

import {
  requireAnyPermission,
  requirePermission,
} from "@/app/feature/auth/auth"

import { adjustStockService } from "../service"
import type { InventoryMutationResult } from "../types"

export async function adjustStockAction(
  _prevState: InventoryMutationResult,
  formData: FormData
): Promise<InventoryMutationResult> {
  const admin =
    String(formData.get("mode")) === "increment"
      ? await requireAnyPermission([
          "inventory.receive",
          "inventory.adjust",
        ])
      : await requirePermission("inventory.adjust")

  const result = await adjustStockService(
    {
      productId:
        formData.get("productId") ??
        String(formData.get("stockKey") ?? "").split(":")[0],
      variantId:
        formData.get("variantId") ||
        String(formData.get("stockKey") ?? "").split(":")[1] ||
        undefined,
      warehouseId: formData.get("warehouseId") || undefined,
      mode: formData.get("mode"),
      quantity: formData.get("quantity"),
      reason: formData.get("reason") || undefined,
    },
    admin.id
  )

  if (result.success) {
    const productId = Number(formData.get("productId"))

    revalidatePath("/admin")
    revalidatePath("/admin/inventory")
    revalidatePath("/admin/products")

    if (Number.isInteger(productId) && productId > 0) {
      revalidatePath(`/admin/inventory/${productId}`)
      revalidatePath(`/admin/products/${productId}/edit`)
    }
  }

  return result
}
