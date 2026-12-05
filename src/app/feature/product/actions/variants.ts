"use server"

import { revalidatePath } from "next/cache"

import {
  requireAnyPermission,
  requirePermission,
} from "@/app/feature/auth/auth"

import {
  adjustVariantStock,
  createVariant,
  setVariantActive,
  updateVariant,
} from "../variants-service"
import type { VariantMutationResult } from "../variants-service"

function revalidateVariant(productId: number) {
  revalidatePath("/admin")
  revalidatePath("/admin/products")
  revalidatePath(`/admin/products/${productId}/edit`)
  revalidatePath(`/admin/products/${productId}/variants`)
  revalidatePath("/admin/inventory")
}

export async function saveVariantAction(
  _prevState: VariantMutationResult,
  formData: FormData
): Promise<VariantMutationResult> {
  const actor = await requirePermission("products.update")
  const productId = Number(formData.get("productId"))
  const variantIdRaw = formData.get("variantId")
  const variantId = variantIdRaw ? Number(variantIdRaw) : undefined

  const payload = {
    productId,
    variantId,
    sku: formData.get("sku"),
    color: formData.get("color") || undefined,
    size: formData.get("size") || undefined,
    price: formData.get("price") || undefined,
    stock: variantId ? undefined : formData.get("stock") || "0",
    imageUrl: formData.get("imageUrl") || undefined,
    isActive: formData.get("isActive") === "on",
  }

  const result = variantId
    ? await updateVariant(payload, actor.id)
    : await createVariant(payload, actor.id)

  if (result.success) revalidateVariant(productId)

  return result
}

export async function toggleVariantAction(
  _prevState: VariantMutationResult,
  formData: FormData
): Promise<VariantMutationResult> {
  const actor = await requirePermission("products.update")
  const productId = Number(formData.get("productId"))

  const result = await setVariantActive(
    {
      productId,
      variantId: formData.get("variantId"),
      isActive: formData.get("isActive") === "true",
    },
    actor.id
  )

  if (result.success) revalidateVariant(productId)

  return result
}

export async function adjustVariantStockAction(
  _prevState: VariantMutationResult,
  formData: FormData
): Promise<VariantMutationResult> {
  const mode = String(formData.get("mode") ?? "set")

  const actor =
    mode === "increment"
      ? await requireAnyPermission(["inventory.receive", "inventory.adjust"])
      : await requirePermission("inventory.adjust")

  const productId = Number(formData.get("productId"))

  const result = await adjustVariantStock(
    {
      productId,
      variantId: formData.get("variantId"),
      mode,
      quantity: formData.get("quantity"),
      reason: formData.get("reason") || undefined,
    },
    actor.id
  )

  if (result.success) revalidateVariant(productId)

  return result
}
