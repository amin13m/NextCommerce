import { adjustWarehouseStock } from "@/app/feature/inventory/operations-service"

import { markProductAndAffectedDirty } from "@/app/feature/recommendation/service"

import {
  createVariantRepository,
  getVariantContextRepository,
  getVariantStockHistoryRepository,
  getVariantsForProductRepository,
  setVariantActiveRepository,
  updateVariantRepository,
} from "./variants-repository"
import {
  variantActiveSchema,
  variantInputSchema,
  variantStockSchema,
} from "./variants-schema"

export interface VariantMutationResult {
  success: boolean
  message: string
  variantId?: number
}

function variantError(error: unknown) {
  const code = error instanceof Error ? error.message : "UNKNOWN"

  const messages: Record<string, string> = {
    PRODUCT_NOT_FOUND: "محصول موردنظر پیدا نشد.",
    VARIANT_NOT_FOUND: "تنوع موردنظر پیدا نشد.",
    VARIANT_SKU_DUPLICATE: "این SKU قبلاً برای تنوع دیگری ثبت شده است.",
    INVENTORY_NEGATIVE_STOCK: "موجودی نمی‌تواند منفی شود.",
    INVENTORY_NO_CHANGE: "موجودی تغییری نکرد.",
    INVENTORY_CONFLICT:
      "موجودی هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
    WAREHOUSE_STOCK_CONFLICT:
      "موجودی انبار هم‌زمان تغییر کرده است. دوباره تلاش کنید.",
  }

  return messages[code] ?? "خطایی در مدیریت تنوع رخ داد."
}

export async function getProductVariants(productId: number) {
  if (!Number.isInteger(productId) || productId <= 0) return []

  const rows = await getVariantsForProductRepository(productId)

  return rows.map((row) => ({
    ...row,
    stock: Number(row.stock ?? 0),
    variantLabel:
      [row.color, row.size].filter(Boolean).join(" / ") || null,
  }))
}

export async function getVariantContext(
  productId: number,
  variantId: number
) {
  return getVariantContextRepository(productId, variantId)
}

export async function getVariantStockHistory(variantId: number) {
  const rows = await getVariantStockHistoryRepository(variantId)

  return rows.map((row) => ({
    ...row,
    beforeStock: Number(row.beforeStock),
    afterStock: Number(row.afterStock),
    delta: Number(row.delta),
  }))
}

export async function createVariant(
  input: unknown,
  actorId: number
): Promise<VariantMutationResult> {
  const parsed = variantInputSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات تنوع معتبر نیست.",
    }
  }

  try {
    const result = createVariantRepository(
      parsed.data.productId,
      {
        sku: parsed.data.sku,
        color: parsed.data.color ?? null,
        size: parsed.data.size ?? null,
        price: parsed.data.price ?? null,
        stock: parsed.data.stock ?? 0,
        imageUrl: parsed.data.imageUrl ?? null,
        isActive: parsed.data.isActive ?? true,
      },
      actorId
    )

    await markProductAndAffectedDirty(
      parsed.data.productId,
      "variant_changed"
    ).catch((error) => console.error("[recommendation] mark dirty failed", error))

    return {
      success: true,
      message: "تنوع جدید ایجاد شد.",
      variantId: result.id,
    }
  } catch (error) {
    return { success: false, message: variantError(error) }
  }
}

export async function updateVariant(
  input: unknown,
  actorId: number
): Promise<VariantMutationResult> {
  const parsed = variantInputSchema.safeParse(input)

  if (!parsed.success || !parsed.data.variantId) {
    return {
      success: false,
      message:
        parsed.success === false
          ? (parsed.error.issues[0]?.message ?? "اطلاعات تنوع معتبر نیست.")
          : "شناسه تنوع الزامی است.",
    }
  }

  try {
    const result = updateVariantRepository(
      parsed.data.productId,
      parsed.data.variantId,
      {
        sku: parsed.data.sku,
        color: parsed.data.color ?? null,
        size: parsed.data.size ?? null,
        price: parsed.data.price ?? null,
        imageUrl: parsed.data.imageUrl ?? null,
        isActive: parsed.data.isActive,
      },
      actorId
    )

    await markProductAndAffectedDirty(
      parsed.data.productId,
      "variant_changed"
    ).catch((error) => console.error("[recommendation] mark dirty failed", error))

    return {
      success: true,
      message: "تنوع با موفقیت ویرایش شد.",
      variantId: result.id,
    }
  } catch (error) {
    return { success: false, message: variantError(error) }
  }
}

export async function setVariantActive(
  input: unknown,
  actorId: number
): Promise<VariantMutationResult> {
  const parsed = variantActiveSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "درخواست تغییر وضعیت معتبر نیست." }
  }

  try {
    const result = setVariantActiveRepository(
      parsed.data.productId,
      parsed.data.variantId,
      parsed.data.isActive,
      actorId
    )

    await markProductAndAffectedDirty(
      parsed.data.productId,
      "variant_changed"
    ).catch((error) => console.error("[recommendation] mark dirty failed", error))

    return {
      success: true,
      message: parsed.data.isActive
        ? "تنوع فعال شد."
        : "تنوع غیرفعال شد.",
      variantId: result.id,
    }
  } catch (error) {
    return { success: false, message: variantError(error) }
  }
}

export async function adjustVariantStock(
  input: unknown,
  actorId: number
): Promise<VariantMutationResult> {
  const parsed = variantStockSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات موجودی معتبر نیست.",
    }
  }

  const context = await getVariantContext(
    parsed.data.productId,
    parsed.data.variantId
  )

  if (!context) {
    return { success: false, message: "تنوع موردنظر پیدا نشد." }
  }

  const result = await adjustWarehouseStock(
    {
      productId: parsed.data.productId,
      variantId: parsed.data.variantId,
      mode: parsed.data.mode,
      quantity: parsed.data.quantity,
      reason: parsed.data.reason || `VARIANT_${parsed.data.variantId}_ADJUST`,
    },
    actorId
  )

  return {
    success: result.success,
    message: result.message,
    variantId: parsed.data.variantId,
  }
}
