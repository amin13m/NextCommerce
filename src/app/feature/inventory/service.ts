import { getInventorySettings } from "@/app/feature/settings/service"

import { adjustStockSchema } from "./schema"
import {
  adjustStockRepository,
  getInventoryLogsRepository,
  getInventoryRepository,
  getInventorySummaryRepository,
} from "./repository"
import type {
  AdjustStockInput,
  InventoryListQuery,
  InventoryListResult,
  InventoryLogItem,
  InventoryMutationResult,
  InventorySummary,
} from "./types"

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getInventoryList(
  query: InventoryListQuery
): Promise<InventoryListResult> {
  const settings = await getInventorySettings()

  const { rows, total, page, pageSize } =
    await getInventoryRepository(query, settings.lowStockThreshold)

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku,
      stock: Number(row.stock),
      status: (row.status ?? "draft") as "draft" | "active" | "archived",
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

/* ==========================================================================
   SUMMARY
   ========================================================================== */

export async function getInventorySummary(): Promise<InventorySummary> {
  const settings = await getInventorySettings()
  const row = await getInventorySummaryRepository(
    settings.lowStockThreshold
  )

  return {
    totalProducts: Number(row?.totalProducts ?? 0),
    totalUnits: Number(row?.totalUnits ?? 0),
    lowStock: Number(row?.lowStock ?? 0),
    outOfStock: Number(row?.outOfStock ?? 0),
  }
}

/* ==========================================================================
   HISTORY
   ========================================================================== */

export async function getInventoryHistory(
  productId: number
): Promise<InventoryLogItem[]> {
  if (!Number.isInteger(productId) || productId <= 0) {
    return []
  }

  const rows = await getInventoryLogsRepository(productId)

  return rows.map((row) => ({
    id: row.id,
    beforeStock: Number(row.beforeStock ?? 0),
    afterStock: Number(row.afterStock ?? 0),
    reason: row.reason,
    createdAt: row.createdAt ?? null,
  }))
}

/* ==========================================================================
   ADJUST
   ========================================================================== */

export async function adjustStockService(
  input: unknown,
  adminId: number
): Promise<InventoryMutationResult> {
  const parsed = adjustStockSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات ارسال‌شده معتبر نیست.",
    }
  }

  if (
    parsed.data.mode !== "set" &&
    parsed.data.quantity < 1
  ) {
    return {
      success: false,
      message: "مقدار تغییر موجودی باید حداقل ۱ باشد.",
    }
  }

  const settings = await getInventorySettings()

  if (
    settings.requireAdjustmentReason &&
    !parsed.data.reason?.trim()
  ) {
    return {
      success: false,
      message:
        "ثبت دلیل برای اصلاح دستی موجودی الزامی است. لطفاً دلیل تغییر را وارد کنید.",
    }
  }

  try {
    const result = await adjustStockRepository(
      parsed.data as AdjustStockInput,
      adminId
    )

    return {
      success: true,
      message: `موجودی از ${result.before} به ${result.after} تغییر یافت.`,
      before: result.before,
      after: result.after,
    }
  } catch (error) {
    const code =
      error instanceof Error ? error.message : "INVENTORY_ERROR"

    const messages: Record<string, string> = {
      INVENTORY_PRODUCT_NOT_FOUND: "محصول موردنظر پیدا نشد.",
      PRODUCT_NOT_FOUND: "محصول موردنظر پیدا نشد.",
      VARIANT_NOT_FOUND: "تنوع انتخاب‌شده پیدا نشد.",
      WAREHOUSE_NOT_FOUND: "انبار انتخاب‌شده معتبر نیست.",
      INVENTORY_NEGATIVE_STOCK: "موجودی نمی‌تواند منفی شود.",
      INVENTORY_NO_CHANGE: "موجودی تغییری نکرد.",
      INVENTORY_CONFLICT:
        "موجودی هم‌زمان توسط کاربر دیگری تغییر کرده است. دوباره تلاش کنید.",
    }

    console.error("[adjustStockService]", error)

    return {
      success: false,
      message:
        messages[code] ?? "خطایی هنگام تغییر موجودی رخ داد.",
    }
  }
}
