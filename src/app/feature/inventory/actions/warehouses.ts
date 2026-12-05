"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { saveWarehouse } from "../operations-service"
import type { InventoryOperationResult } from "../operations-types"

export async function saveWarehouseAction(
  _prevState: InventoryOperationResult,
  formData: FormData
): Promise<InventoryOperationResult> {
  const actor = await requirePermission("warehouses.manage")

  const result = await saveWarehouse(
    {
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      code: formData.get("code"),
      city: formData.get("city") || undefined,
      address: formData.get("address") || undefined,
      phone: formData.get("phone") || undefined,
      isActive: formData.get("isActive") === "on",
      isDefault: formData.get("isDefault") === "on",
    },
    actor.id
  )

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/inventory")
    revalidatePath("/admin/inventory/warehouses")
    revalidatePath("/admin/inventory/receipts")
    revalidatePath("/admin/inventory/counts")
  }

  return result
}
