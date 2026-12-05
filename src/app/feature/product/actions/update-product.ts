"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { updateProductService } from "../service"
import type { ProductMutationResult } from "../types"

function optionalString(
  formData: FormData,
  key: string
): string | undefined {
  const value = formData.get(key)

  if (typeof value !== "string") {
    return undefined
  }

  const trimmed = value.trim()

  return trimmed.length > 0 ? trimmed : undefined
}

function positiveNumbers(values: FormDataEntryValue[]): number[] {
  return values
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value > 0)
}

export async function updateProductAction(
  _prevState: ProductMutationResult,
  formData: FormData
): Promise<ProductMutationResult> {
  const admin = await requirePermission("products.update")

  const images = formData
    .getAll("images")
    .filter(
      (value): value is File =>
        value instanceof File && value.size > 0
    )

  const result = await updateProductService({
    id: formData.get("id"),
    name: formData.get("name"),
    brand: optionalString(formData, "brand"),
    shortDescription: optionalString(formData, "shortDescription"),
    description: optionalString(formData, "description"),
    price: formData.get("price"),
    discount: formData.get("discount"),
    stock: formData.get("stock"),
    status: formData.get("status"),
    isFeatured: formData.get("isFeatured") === "on",
    seoTitle: optionalString(formData, "seoTitle"),
    seoDescription: optionalString(formData, "seoDescription"),
    categories: formData.getAll("categories"),
    tags: formData.getAll("tags"),
    images,
    removeMediaIds: positiveNumbers(formData.getAll("removeMediaIds")),
  }, admin.id)

  if (result.success) {
    const id = Number(formData.get("id"))

    revalidatePath("/admin")
    revalidatePath("/admin/products")

    if (Number.isInteger(id) && id > 0) {
      revalidatePath(`/admin/products/${id}/edit`)
    }
  }

  return result
}
