"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  confirmCount,
  createCount,
} from "../operations-service"
import type { InventoryOperationResult } from "../operations-types"

function revalidateCounts() {
  revalidatePath("/admin")
  revalidatePath("/admin/inventory")
  revalidatePath("/admin/inventory/counts")
  revalidatePath("/admin/inventory/discrepancies")
  revalidatePath("/admin/inventory/warehouses")
  revalidatePath("/admin/inventory/history")
}

export async function createCountAction(
  _prevState: InventoryOperationResult,
  formData: FormData
): Promise<InventoryOperationResult> {
  const actor = await requirePermission("inventory.count")

  const productIds = formData.getAll("productId").map(Number)
  const variantIds = formData.getAll("variantId").map((value) => {
    const raw = String(value)
    return raw ? Number(raw) : null
  })
  const countedStocks = formData.getAll("countedStock").map(Number)
  const reasons = formData.getAll("discrepancyReason").map(String)

  const items = productIds.map((productId, index) => ({
    productId,
    variantId: Number.isInteger(variantIds[index])
      ? variantIds[index]
      : null,
    countedStock: Number.isFinite(countedStocks[index])
      ? countedStocks[index]
      : 0,
    discrepancyReason: reasons[index] || undefined,
  }))

  const result = await createCount(
    {
      warehouseId: Number(formData.get("warehouseId")),
      note: String(formData.get("note") || "") || undefined,
      confirm: String(formData.get("confirm") || "true") === "true",
      items,
    },
    actor.id
  )

  if (result.success) revalidateCounts()

  return result
}

export async function confirmCountAction(
  _prevState: InventoryOperationResult,
  formData: FormData
): Promise<InventoryOperationResult> {
  const actor = await requirePermission("inventory.count")
  const countId = Number(formData.get("countId"))

  const result = await confirmCount(countId, actor.id)

  if (result.success) revalidateCounts()

  return result
}
