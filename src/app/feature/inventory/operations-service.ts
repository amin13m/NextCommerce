import {
  adjustWarehouseStockRepository,
  confirmCountRepository,
  confirmReceiptRepository,
  createCountRepository,
  createReceiptRepository,
  getActiveWarehouseOptionsRepository,
  getCountsRepository,
  getDiscrepancyRepository,
  getMovementHistoryRepository,
  getReceiptsRepository,
  getStockOptionsRepository,
  getWarehousesRepository,
  getWarehouseStockRepository,
  upsertWarehouseRepository,
} from "./operations-repository"
import {
  countInputSchema,
  receiptInputSchema,
  warehouseInputSchema,
} from "./operations-schema"
import type {
  InventoryCountItem,
  InventoryOperationResult,
  InventoryReceiptItem,
  StockOption,
  WarehouseItem,
  WarehouseStockItem,
} from "./operations-types"

function operationError(error: unknown): string {
  const code = error instanceof Error ? error.message : "UNKNOWN"

  const messages: Record<string, string> = {
    WAREHOUSE_NOT_FOUND: "انبار انتخاب‌شده معتبر یا فعال نیست.",
    WAREHOUSE_CODE_DUPLICATE: "کد انبار تکراری است.",
    PRODUCT_NOT_FOUND: "محصول موردنظر پیدا نشد.",
    VARIANT_NOT_FOUND: "تنوع انتخاب‌شده با محصول هم‌خوانی ندارد.",
    RECEIPT_NOT_FOUND: "رسید کالا پیدا نشد.",
    RECEIPT_ALREADY_PROCESSED: "این رسید قبلاً تأیید شده است.",
    COUNT_NOT_FOUND: "سند شمارش پیدا نشد.",
    COUNT_ALREADY_PROCESSED: "این شمارش قبلاً تأیید شده است.",
    COUNT_EMPTY: "حداقل یک ردیف برای شمارش انتخاب کنید.",
    COUNT_DUPLICATE_ITEM: "یک ردیف تکراری در شمارش وجود دارد.",
    DISCREPANCY_REASON_REQUIRED:
      "برای هر ردیف دارای مغایرت، ثبت دلیل الزامی است.",
    INVENTORY_NEGATIVE_STOCK: "موجودی نمی‌تواند منفی شود.",
    INVENTORY_NO_CHANGE: "موجودی تغییری نکرد.",
    INVENTORY_CONFLICT:
      "موجودی هم‌زمان توسط کاربر دیگری تغییر کرده است. دوباره تلاش کنید.",
    WAREHOUSE_STOCK_CONFLICT:
      "موجودی انبار هم‌زمان تغییر کرده است. دوباره تلاش کنید.",
  }

  return messages[code] ?? "خطایی در عملیات انبار رخ داد."
}

export async function getWarehouses(): Promise<WarehouseItem[]> {
  return getWarehousesRepository()
}

export async function getWarehouseOptions() {
  return getActiveWarehouseOptionsRepository()
}

export async function saveWarehouse(
  input: unknown,
  actorId: number
): Promise<InventoryOperationResult> {
  const parsed = warehouseInputSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات انبار معتبر نیست.",
    }
  }

  try {
    const result = upsertWarehouseRepository(
      {
        ...parsed.data,
        city: parsed.data.city ?? null,
        address: parsed.data.address ?? null,
        phone: parsed.data.phone ?? null,
      },
      actorId
    )

    return {
      success: true,
      message: parsed.data.id
        ? "انبار با موفقیت ویرایش شد."
        : "انبار جدید ایجاد شد.",
      id: result.id,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}

export async function getWarehouseStock(
  warehouseId?: number
): Promise<WarehouseStockItem[]> {
  const rows = await getWarehouseStockRepository(warehouseId)

  return rows.map((row) => ({
    warehouseId: row.warehouseId,
    warehouseName: row.warehouseName,
    productId: row.productId,
    productName: row.productName,
    productSku: row.productSku,
    variantId: row.variantId,
    variantLabel:
      [row.color, row.size].filter(Boolean).join(" / ") || null,
    stock: Number(row.stock),
  }))
}

export async function getStockOptions(): Promise<StockOption[]> {
  return getStockOptionsRepository()
}

export async function getReceipts(query: {
  status?: string
  search?: string
  page?: number
  pageSize?: number
}): Promise<{
  items: InventoryReceiptItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}> {
  const result = await getReceiptsRepository(query)

  return {
    items: result.rows.map((row) => ({
      ...row,
      status: row.status as InventoryReceiptItem["status"],
    })),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    pageCount: Math.max(Math.ceil(result.total / result.pageSize), 1),
  }
}

export async function createReceipt(
  input: unknown,
  actorId: number
): Promise<InventoryOperationResult> {
  const parsed = receiptInputSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات رسید معتبر نیست.",
    }
  }

  try {
    const result = createReceiptRepository(
      {
        warehouseId: parsed.data.warehouseId,
        productId: parsed.data.productId,
        variantId: parsed.data.variantId ?? null,
        quantity: parsed.data.quantity,
        reference: parsed.data.reference ?? null,
        note: parsed.data.note ?? null,
      },
      actorId
    )

    return {
      success: true,
      message: "رسید کالا ثبت شد و در انتظار تأیید است.",
      id: result.id,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}

export async function confirmReceipt(
  receiptId: number,
  actorId: number
): Promise<InventoryOperationResult> {
  try {
    const result = confirmReceiptRepository(receiptId, actorId)

    return {
      success: true,
      message: `رسید تأیید شد و موجودی از ${result.before} به ${result.after} رسید.`,
      id: result.id,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}

export async function getCounts(query: {
  status?: string
  page?: number
  pageSize?: number
}): Promise<{
  items: InventoryCountItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}> {
  const result = await getCountsRepository(query)

  return {
    items: result.rows.map((row) => ({
      ...row,
      status: row.status as InventoryCountItem["status"],
    })),
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    pageCount: Math.max(Math.ceil(result.total / result.pageSize), 1),
  }
}

export async function createCount(
  input: {
    warehouseId: number
    note?: string
    confirm?: boolean
    items: Array<{
      productId: number
      variantId?: number | null
      countedStock: number
      discrepancyReason?: string
    }>
  },
  actorId: number
): Promise<InventoryOperationResult> {
  if (input.items.length === 0) {
    return { success: false, message: "حداقل یک ردیف برای شمارش انتخاب کنید." }
  }

  const parsed = countInputSchema.safeParse({
    warehouseId: input.warehouseId,
    note: input.note,
    confirm: input.confirm,
    productIds: input.items.map((item) => item.productId),
    variantIds: input.items.map((item) => item.variantId ?? null),
    countedStocks: input.items.map((item) => item.countedStock),
    discrepancyReasons: input.items.map(
      (item) => item.discrepancyReason ?? ""
    ),
  })

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات شمارش معتبر نیست.",
    }
  }

  try {
    const items = parsed.data.productIds.map((productId, index) => ({
      productId,
      variantId: parsed.data.variantIds[index] ?? null,
      countedStock: parsed.data.countedStocks[index],
      discrepancyReason: parsed.data.discrepancyReasons[index] || null,
    }))

    const result = createCountRepository(
      {
        warehouseId: parsed.data.warehouseId,
        note: parsed.data.note ?? null,
        confirm: parsed.data.confirm ?? true,
        items,
      },
      actorId
    )

    return {
      success: true,
      message: parsed.data.confirm === false
        ? "سند شمارش ذخیره شد و در انتظار تأیید است."
        : "شمارش ثبت و موجودی به‌روزرسانی شد.",
      id: result.id,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}

export async function confirmCount(
  countId: number,
  actorId: number
): Promise<InventoryOperationResult> {
  try {
    const result = confirmCountRepository(countId, actorId)

    return {
      success: true,
      message: "سند شمارش تأیید و موجودی اصلاح شد.",
      id: result.id,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}

export async function getMovements(productId?: number) {
  const rows = await getMovementHistoryRepository(productId)

  return rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    productName: row.productName,
    productSku: row.productSku,
    variantId: row.variantId,
    variantLabel:
      [row.color, row.size].filter(Boolean).join(" / ") || null,
    warehouseName: row.warehouseName,
    beforeStock: Number(row.beforeStock),
    afterStock: Number(row.afterStock),
    delta: Number(row.delta),
    reason: row.reason,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    actorName: row.actorName,
    createdAt: row.createdAt,
  }))
}

export async function getDiscrepancies() {
  const rows = await getDiscrepancyRepository()

  return rows.map((row) => ({
    id: row.id,
    countId: row.countId,
    warehouseName: row.warehouseName,
    productId: row.productId,
    productName: row.productName,
    productSku: row.productSku,
    variantId: row.variantId,
    variantLabel:
      [row.color, row.size].filter(Boolean).join(" / ") || null,
    systemStock: Number(row.systemStock),
    countedStock: Number(row.countedStock),
    delta: Number(row.countedStock) - Number(row.systemStock),
    discrepancyReason: row.discrepancyReason,
    createdAt: row.createdAt,
  }))
}

export async function adjustWarehouseStock(
  input: {
    warehouseId?: number | null
    productId: number
    variantId?: number | null
    mode: "set" | "increment" | "decrement"
    quantity: number
    reason?: string
  },
  actorId: number
): Promise<InventoryOperationResult> {
  try {
    const result = adjustWarehouseStockRepository(input, actorId)

    return {
      success: true,
      message: `موجودی انبار از ${result.before} به ${result.after} تغییر یافت.`,
      id: result.warehouseId,
    }
  } catch (error) {
    return { success: false, message: operationError(error) }
  }
}
