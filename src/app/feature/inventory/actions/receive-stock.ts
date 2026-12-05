"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  confirmReceipt,
  createReceipt,
} from "../operations-service"
import type { InventoryOperationResult } from "../operations-types"

function revalidateInventory(productId?: number) {
  revalidatePath("/admin")
  revalidatePath("/admin/inventory")
  revalidatePath("/admin/inventory/receipts")
  revalidatePath("/admin/inventory/warehouses")

  if (productId && Number.isInteger(productId) && productId > 0) {
    revalidatePath(`/admin/inventory/${productId}`)
    revalidatePath(`/admin/products/${productId}/edit`)
  }
}

export async function createReceiptAction(
  _prevState: InventoryOperationResult,
  formData: FormData
): Promise<InventoryOperationResult> {
  const actor = await requirePermission("inventory.receive")

  const stockKey = String(formData.get("stockKey") ?? "")
  const [stockProductId, stockVariantId] = stockKey.split(":")

  const productId = formData.get("productId") ?? stockProductId
  const variantId =
    formData.get("variantId") ?? (stockVariantId || undefined)

  const result = await createReceipt(
    {
      warehouseId: formData.get("warehouseId"),
      productId,
      variantId,
      quantity: formData.get("quantity"),
      reference: formData.get("reference") || undefined,
      note: formData.get("note") || undefined,
    },
    actor.id
  )

  if (result.success) {
    revalidateInventory(Number(productId))
  }

  return result
}

export async function confirmReceiptAction(
  _prevState: InventoryOperationResult,
  formData: FormData
): Promise<InventoryOperationResult> {
  const actor = await requirePermission("inventory.receive")
  const receiptId = Number(formData.get("receiptId"))

  const result = await confirmReceipt(receiptId, actor.id)

  if (result.success) {
    revalidateInventory(Number(formData.get("productId")))
  }

  return result
}
