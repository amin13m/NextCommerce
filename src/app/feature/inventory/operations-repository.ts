import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { db } from "@/db"
import {
  adminLogs,
  inventoryCountItems,
  inventoryCounts,
  inventoryLogs,
  inventoryMovements,
  inventoryReceipts,
  productVariants,
  products,
  users,
  warehouseStock,
  warehouses,
} from "@/db/schema"

import {
  applyStockChangeTx,
  currentAggregateStockTx,
  ensureWarehouseStockTx,
  insertInventoryMovementTx,
} from "./stock-ledger"
import {
  onInventoryAdjustedTx,
  onVariantInventoryAdjustedTx,
} from "@/app/feature/tasks/events"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]
const createdByUser = alias(users, "receipt_created_by")
const confirmedByUser = alias(users, "receipt_confirmed_by")
const countCreatedByUser = alias(users, "count_created_by")
const countConfirmedByUser = alias(users, "count_confirmed_by")

function variantLabel(color: string | null, size: string | null) {
  return [color, size].filter(Boolean).join(" / ") || null
}

function toReceiptStatus(value: string | null) {
  return value === "confirmed" || value === "cancelled"
    ? value
    : ("pending" as const)
}

function toCountStatus(value: string | null) {
  return value === "pending" || value === "cancelled"
    ? value
    : ("confirmed" as const)
}

function normalizeReason(value: string | null | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed.slice(0, 300) : null
}

/* ==========================================================================
   WAREHOUSES
   ========================================================================== */

type WarehouseQuantityRow = {
  warehouseId: number
  warehouseName: string
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  color: string | null
  size: string | null
  stock: number
}

/**
 * Derives per-warehouse quantities from the canonical inventory records
 * (`products.stock` / `product_variants.stock`) combined with the warehouse
 * allocation ledger. The default warehouse holds whatever has not been
 * allocated to a secondary warehouse, so totals equal the inventory aggregates
 * and the product/variant mirror rows are never counted twice.
 */
async function getWarehouseQuantityRows(): Promise<WarehouseQuantityRow[]> {
  const [warehouseRows, productRows, variantRows, allocationRows] =
    await Promise.all([
      db
        .select({
          id: warehouses.id,
          name: warehouses.name,
          isActive: warehouses.isActive,
          isDefault: warehouses.isDefault,
        })
        .from(warehouses)
        .orderBy(desc(warehouses.isDefault), asc(warehouses.name)),
      db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stock: products.stock,
        })
        .from(products)
        .where(isNull(products.deletedAt))
        .orderBy(asc(products.name)),
      db
        .select({
          id: productVariants.id,
          productId: productVariants.productId,
          color: productVariants.color,
          size: productVariants.size,
          stock: productVariants.stock,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(isNull(products.deletedAt))
        .orderBy(asc(productVariants.productId), asc(productVariants.id)),
      db
        .select({
          warehouseId: warehouseStock.warehouseId,
          productId: warehouseStock.productId,
          variantId: warehouseStock.variantId,
          stock: warehouseStock.stock,
        })
        .from(warehouseStock),
    ])

  const defaultWarehouseId =
    warehouseRows.find((warehouse) => warehouse.isDefault)?.id ??
    warehouseRows.find((warehouse) => warehouse.isActive)?.id ??
    null

  const allocationKey = (productId: number, variantId: number | null) =>
    `${productId}:${variantId ?? "base"}`

  const allocationsByWarehouse = new Map<number, Map<string, number>>()
  const allocatedOutsideDefault = new Map<string, number>()

  for (const allocation of allocationRows) {
    const key = allocationKey(allocation.productId, allocation.variantId)
    const stock = Number(allocation.stock ?? 0)

    const perWarehouse =
      allocationsByWarehouse.get(allocation.warehouseId) ??
      new Map<string, number>()
    perWarehouse.set(key, (perWarehouse.get(key) ?? 0) + stock)
    allocationsByWarehouse.set(allocation.warehouseId, perWarehouse)

    if (allocation.warehouseId !== defaultWarehouseId) {
      allocatedOutsideDefault.set(
        key,
        (allocatedOutsideDefault.get(key) ?? 0) + stock
      )
    }
  }

  const variantsByProduct = new Map<number, typeof variantRows>()
  for (const variant of variantRows) {
    if (variant.productId === null) continue

    const list = variantsByProduct.get(variant.productId) ?? []
    list.push(variant)
    variantsByProduct.set(variant.productId, list)
  }

  const items: Array<{
    key: string
    productId: number
    productName: string
    productSku: string
    variantId: number | null
    color: string | null
    size: string | null
    stock: number
  }> = []

  for (const product of productRows) {
    items.push({
      key: allocationKey(product.id, null),
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      variantId: null,
      color: null,
      size: null,
      stock: Number(product.stock ?? 0),
    })

    for (const variant of variantsByProduct.get(product.id) ?? []) {
      items.push({
        key: allocationKey(product.id, variant.id),
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        variantId: variant.id,
        color: variant.color,
        size: variant.size,
        stock: Number(variant.stock ?? 0),
      })
    }
  }

  const rows: WarehouseQuantityRow[] = []

  for (const warehouse of warehouseRows) {
    const allocations = allocationsByWarehouse.get(warehouse.id)

    if (warehouse.id === defaultWarehouseId) {
      for (const item of items) {
        rows.push({
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          productId: item.productId,
          productName: item.productName,
          productSku: item.productSku,
          variantId: item.variantId,
          color: item.color,
          size: item.size,
          stock: Math.max(
            0,
            item.stock - (allocatedOutsideDefault.get(item.key) ?? 0)
          ),
        })
      }

      continue
    }

    if (!allocations) continue

    for (const item of items) {
      const stock = allocations.get(item.key)
      if (stock === undefined) continue

      rows.push({
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        variantId: item.variantId,
        color: item.color,
        size: item.size,
        stock,
      })
    }
  }

  return rows
}

export async function getWarehousesRepository() {
  const [rows, quantities] = await Promise.all([
    db
      .select({
        id: warehouses.id,
        name: warehouses.name,
        code: warehouses.code,
        city: warehouses.city,
        address: warehouses.address,
        phone: warehouses.phone,
        isActive: warehouses.isActive,
        isDefault: warehouses.isDefault,
      })
      .from(warehouses)
      .orderBy(desc(warehouses.isDefault), asc(warehouses.name)),
    getWarehouseQuantityRows(),
  ])

  return rows.map((row) => {
    const items = quantities.filter((item) => item.warehouseId === row.id)

    return {
      ...row,
      stockUnits: items.reduce((total, item) => total + item.stock, 0),
      productCount: new Set(items.map((item) => item.productId)).size,
    }
  })
}

export async function getActiveWarehouseOptionsRepository() {
  return db
    .select({
      id: warehouses.id,
      name: warehouses.name,
      code: warehouses.code,
      isDefault: warehouses.isDefault,
    })
    .from(warehouses)
    .where(eq(warehouses.isActive, true))
    .orderBy(desc(warehouses.isDefault), asc(warehouses.name))
}

export function upsertWarehouseRepository(
  input: {
    id?: number
    name: string
    code: string
    city?: string | null
    address?: string | null
    phone?: string | null
    isActive?: boolean
    isDefault?: boolean
  },
  actorId: number
) {
  return db.transaction((tx) => {
    const now = new Date()
    const code = input.code.trim().toUpperCase()

    const duplicate = tx
      .select({ id: warehouses.id })
      .from(warehouses)
      .where(
        input.id
          ? and(eq(warehouses.code, code), sql`${warehouses.id} <> ${input.id}`)
          : eq(warehouses.code, code)
      )
      .get()

    if (duplicate) {
      throw new Error("WAREHOUSE_CODE_DUPLICATE")
    }

    let id = input.id

    if (input.isDefault) {
      tx.update(warehouses)
        .set({ isDefault: false, updatedAt: now })
        .run()
    }

    if (id) {
      const updated = tx
        .update(warehouses)
        .set({
          name: input.name.trim(),
          code,
          city: input.city?.trim() || null,
          address: input.address?.trim() || null,
          phone: input.phone?.trim() || null,
          isActive: input.isActive ?? true,
          isDefault: input.isDefault ?? false,
          updatedAt: now,
        })
        .where(eq(warehouses.id, id))
        .run()

      if (updated.changes !== 1) throw new Error("WAREHOUSE_NOT_FOUND")
    } else {
      id = tx
        .insert(warehouses)
        .values({
          name: input.name.trim(),
          code,
          city: input.city?.trim() || null,
          address: input.address?.trim() || null,
          phone: input.phone?.trim() || null,
          isActive: input.isActive ?? true,
          isDefault: input.isDefault ?? false,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: warehouses.id })
        .get().id
    }

    const hasDefault = tx
      .select({ id: warehouses.id })
      .from(warehouses)
      .where(eq(warehouses.isDefault, true))
      .get()

    if (!hasDefault && id) {
      tx.update(warehouses)
        .set({ isDefault: true })
        .where(eq(warehouses.id, id))
        .run()
    }

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: input.id ? "WAREHOUSE_UPDATED" : "WAREHOUSE_CREATED",
        entity: "warehouse",
        entityId: id ?? null,
        description: input.id
          ? `انبار «${input.name}» ویرایش شد.`
          : `انبار «${input.name}» ایجاد شد.`,
        metadata: JSON.stringify({ code, isDefault: input.isDefault ?? false }),
        createdAt: now,
      })
      .run()

    return { id: id as number }
  })
}

/* ==========================================================================
   STOCK OPTIONS / LEVELS
   ========================================================================== */

export async function getStockOptionsRepository() {
  const productRows = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
    })
    .from(products)
    .where(and(isNull(products.deletedAt), eq(products.status, "active")))
    .orderBy(asc(products.name))

  const variantRows = await db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      color: productVariants.color,
      size: productVariants.size,
      stock: productVariants.stock,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(productVariants.isActive, true),
        isNull(products.deletedAt)
      )
    )
    .orderBy(asc(productVariants.productId), asc(productVariants.id))

  const options: Array<{
    productId: number
    productName: string
    productSku: string
    variantId: number | null
    variantLabel: string | null
    stock: number
  }> = []

  for (const product of productRows) {
    const variants = variantRows.filter(
      (variant) => variant.productId === product.id
    )

    if (variants.length === 0) {
      options.push({
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        variantId: null,
        variantLabel: null,
        stock: Number(product.stock ?? 0),
      })
      continue
    }

    for (const variant of variants) {
      options.push({
        productId: product.id,
        productName: product.name,
        productSku: variant.sku ?? product.sku,
        variantId: variant.id,
        variantLabel:
          variantLabel(variant.color, variant.size) ?? `تنوع #${variant.id}`,
        stock: Number(variant.stock ?? 0),
      })
    }
  }

  return options
}

export function getWarehouseStockLevelTx(
  tx: DbTx,
  warehouseId: number,
  productId: number,
  variantId: number | null
): number {
  const row = tx
    .select({ stock: warehouseStock.stock })
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, warehouseId),
        eq(warehouseStock.productId, productId),
        variantId === null
          ? isNull(warehouseStock.variantId)
          : eq(warehouseStock.variantId, variantId)
      )
    )
    .get()

  if (row) return Number(row.stock)

  const warehouse = tx
    .select({ isDefault: warehouses.isDefault })
    .from(warehouses)
    .where(eq(warehouses.id, warehouseId))
    .get()

  ensureWarehouseStockTx(tx, {
    warehouseId,
    productId,
    variantId,
    initialStock: warehouse?.isDefault
      ? currentAggregateStockTx(tx, productId, variantId)
      : 0,
  })

  return warehouse?.isDefault
    ? currentAggregateStockTx(tx, productId, variantId)
    : 0
}

export async function getWarehouseStockRepository(
  warehouseId?: number,
  limit = 200
) {
  const rows = await getWarehouseQuantityRows()

  return rows
    .filter((row) => (warehouseId ? row.warehouseId === warehouseId : true))
    .slice(0, limit)
}

/* ==========================================================================
   RECEIPTS
   ========================================================================== */

export async function getPendingReceiptsForEntityRepository(input: {
  productId: number
  variantId?: number | null
  limit?: number
}) {
  const conditions: SQL[] = [
    eq(inventoryReceipts.productId, input.productId),
    eq(inventoryReceipts.status, "pending"),
  ]

  if (input.variantId !== undefined) {
    conditions.push(
      input.variantId === null
        ? isNull(inventoryReceipts.variantId)
        : eq(inventoryReceipts.variantId, input.variantId)
    )
  }

  return db
    .select({
      id: inventoryReceipts.id,
      quantity: inventoryReceipts.quantity,
      reference: inventoryReceipts.reference,
      warehouseName: warehouses.name,
      createdAt: inventoryReceipts.createdAt,
    })
    .from(inventoryReceipts)
    .innerJoin(warehouses, eq(warehouses.id, inventoryReceipts.warehouseId))
    .where(and(...conditions))
    .orderBy(desc(inventoryReceipts.createdAt), desc(inventoryReceipts.id))
    .limit(input.limit ?? 10)
}

/**
 * Resolves pending receipts for a variant without trusting a product id from
 * the browser. Used by task-detail business actions.
 */
export async function getPendingReceiptsForVariantRepository(
  variantId: number,
  limit = 10
) {
  const variant = db
    .select({ productId: productVariants.productId })
    .from(productVariants)
    .where(eq(productVariants.id, variantId))
    .get()

  if (!variant || variant.productId === null) return []

  return getPendingReceiptsForEntityRepository({
    productId: variant.productId,
    variantId,
    limit,
  })
}

export async function getReceiptsRepository(query: {
  status?: string
  search?: string
  page?: number
  pageSize?: number
}) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 100)
  const conditions: SQL[] = []

  if (query.status && query.status !== "all") {
    conditions.push(eq(inventoryReceipts.status, query.status as never))
  }

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(products.name, term),
        like(products.sku, term),
        like(inventoryReceipts.reference, term)
      ) as SQL
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select({
      id: inventoryReceipts.id,
      warehouseId: inventoryReceipts.warehouseId,
      warehouseName: warehouses.name,
      productId: inventoryReceipts.productId,
      productName: products.name,
      productSku: products.sku,
      variantId: inventoryReceipts.variantId,
      color: productVariants.color,
      size: productVariants.size,
      quantity: inventoryReceipts.quantity,
      status: inventoryReceipts.status,
      reference: inventoryReceipts.reference,
      note: inventoryReceipts.note,
      createdByName: createdByUser.name,
      confirmedByName: confirmedByUser.name,
      createdAt: inventoryReceipts.createdAt,
      confirmedAt: inventoryReceipts.confirmedAt,
    })
    .from(inventoryReceipts)
    .innerJoin(warehouses, eq(warehouses.id, inventoryReceipts.warehouseId))
    .innerJoin(products, eq(products.id, inventoryReceipts.productId))
    .leftJoin(
      productVariants,
      eq(productVariants.id, inventoryReceipts.variantId)
    )
    .leftJoin(createdByUser, eq(createdByUser.id, inventoryReceipts.createdBy))
    .leftJoin(
      confirmedByUser,
      eq(confirmedByUser.id, inventoryReceipts.confirmedBy)
    )
    .where(where)
    .orderBy(desc(inventoryReceipts.createdAt), desc(inventoryReceipts.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(inventoryReceipts)
    .innerJoin(products, eq(products.id, inventoryReceipts.productId))
    .where(where)

  return {
    rows: rows.map((row) => ({
      ...row,
      quantity: Number(row.quantity),
      variantLabel: variantLabel(row.color, row.size),
      status: toReceiptStatus(row.status),
    })),
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export function createReceiptRepository(
  input: {
    warehouseId: number
    productId: number
    variantId: number | null
    quantity: number
    reference?: string | null
    note?: string | null
  },
  actorId: number
) {
  return db.transaction((tx) => {
    const product = tx
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(
        and(eq(products.id, input.productId), isNull(products.deletedAt))
      )
      .get()

    if (!product) throw new Error("PRODUCT_NOT_FOUND")

    if (input.variantId !== null) {
      const variant = tx
        .select({ id: productVariants.id, productId: productVariants.productId })
        .from(productVariants)
        .where(eq(productVariants.id, input.variantId))
        .get()

      if (!variant || variant.productId !== input.productId) {
        throw new Error("VARIANT_NOT_FOUND")
      }
    }

    const warehouse = tx
      .select({ id: warehouses.id, isActive: warehouses.isActive })
      .from(warehouses)
      .where(eq(warehouses.id, input.warehouseId))
      .get()

    if (!warehouse || !warehouse.isActive) {
      throw new Error("WAREHOUSE_NOT_FOUND")
    }

    const now = new Date()

    const id = tx
      .insert(inventoryReceipts)
      .values({
        warehouseId: input.warehouseId,
        productId: input.productId,
        variantId: input.variantId,
        quantity: input.quantity,
        status: "pending",
        reference: input.reference?.trim() || null,
        note: input.note?.trim() || null,
        createdBy: actorId,
        createdAt: now,
      })
      .returning({ id: inventoryReceipts.id })
      .get().id

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "INVENTORY_RECEIPT_CREATED",
        entity: "inventory_receipt",
        entityId: id,
        description: `رسید کالای «${product.name}» به تعداد ${input.quantity} ثبت شد و در انتظار تأیید است.`,
        metadata: JSON.stringify({
          warehouseId: input.warehouseId,
          productId: input.productId,
          variantId: input.variantId,
          quantity: input.quantity,
        }),
        createdAt: now,
      })
      .run()

    return { id }
  })
}

export function confirmReceiptRepository(receiptId: number, actorId: number) {
  return db.transaction((tx) => {
    const receipt = tx
      .select({
        id: inventoryReceipts.id,
        warehouseId: inventoryReceipts.warehouseId,
        productId: inventoryReceipts.productId,
        variantId: inventoryReceipts.variantId,
        quantity: inventoryReceipts.quantity,
        status: inventoryReceipts.status,
        reference: inventoryReceipts.reference,
        productName: products.name,
      })
      .from(inventoryReceipts)
      .innerJoin(products, eq(products.id, inventoryReceipts.productId))
      .where(eq(inventoryReceipts.id, receiptId))
      .get()

    if (!receipt) throw new Error("RECEIPT_NOT_FOUND")

    if (receipt.status !== "pending") {
      throw new Error("RECEIPT_ALREADY_PROCESSED")
    }

    const claimed = tx
      .update(inventoryReceipts)
      .set({ status: "confirmed", confirmedBy: actorId, confirmedAt: new Date() })
      .where(
        and(
          eq(inventoryReceipts.id, receiptId),
          eq(inventoryReceipts.status, "pending")
        )
      )
      .run()

    if (claimed.changes !== 1) throw new Error("RECEIPT_ALREADY_PROCESSED")

    const variantId = receipt.variantId ?? null
    const before = currentAggregateStockTx(
      tx,
      receipt.productId,
      variantId
    )
    const after = before + receipt.quantity

    const warehouse = tx
      .select({ isDefault: warehouses.isDefault })
      .from(warehouses)
      .where(eq(warehouses.id, receipt.warehouseId))
      .get()

    applyStockChangeTx(tx, {
      productId: receipt.productId,
      variantId,
      before,
      after,
      reason: `RECEIPT_${receipt.id}`,
      sourceType: "receiving",
      sourceId: receipt.id,
      actorId,
      warehouseId: receipt.warehouseId,
      warehouseInitialStock: warehouse?.isDefault ? before : 0,
      metadata: { reference: receipt.reference ?? null },
    })

    tx.insert(inventoryLogs)
      .values({
        productId: receipt.productId,
        beforeStock: before,
        afterStock: after,
        reason: `RECEIPT_${receipt.id}`,
        createdAt: new Date(),
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "INVENTORY_RECEIPT_CONFIRMED",
        entity: "inventory_receipt",
        entityId: receipt.id,
        description: `رسید «${receipt.productName}» تأیید و ${receipt.quantity} عدد به موجودی اضافه شد.`,
        metadata: JSON.stringify({
          before,
          after,
          warehouseId: receipt.warehouseId,
          variantId,
        }),
        createdAt: new Date(),
      })
      .run()

    if (variantId !== null) {
      onVariantInventoryAdjustedTx(tx, {
        productId: receipt.productId,
        variantId,
        productName: receipt.productName,
        before,
        after,
        mode: "increment",
        suppressReceiveTask: true,
        confirmedReceipt: true,
      })
    } else {
      onInventoryAdjustedTx(tx, {
        productId: receipt.productId,
        productName: receipt.productName,
        before,
        after,
        mode: "increment",
        suppressReceiveTask: true,
        confirmedReceipt: true,
      })
    }

    return { id: receipt.id, before, after }
  })
}

/* ==========================================================================
   COUNTS
   ========================================================================== */

export async function getCountsRepository(query: {
  status?: string
  page?: number
  pageSize?: number
}) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 100)
  const conditions: SQL[] = []

  if (query.status && query.status !== "all") {
    conditions.push(eq(inventoryCounts.status, query.status as never))
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const countRows = await db
    .select({
      id: inventoryCounts.id,
      warehouseId: inventoryCounts.warehouseId,
      warehouseName: warehouses.name,
      status: inventoryCounts.status,
      note: inventoryCounts.note,
      createdByName: countCreatedByUser.name,
      confirmedByName: countConfirmedByUser.name,
      createdAt: inventoryCounts.createdAt,
      confirmedAt: inventoryCounts.confirmedAt,
      lineCount: sql<number>`(
        SELECT COUNT(*) FROM inventory_count_items i
        WHERE i.count_id = ${inventoryCounts.id}
      )`,
      discrepancyCount: sql<number>`(
        SELECT COUNT(*) FROM inventory_count_items i
        WHERE i.count_id = ${inventoryCounts.id}
          AND i.system_stock <> i.counted_stock
      )`,
    })
    .from(inventoryCounts)
    .innerJoin(warehouses, eq(warehouses.id, inventoryCounts.warehouseId))
    .leftJoin(
      countCreatedByUser,
      eq(countCreatedByUser.id, inventoryCounts.createdBy)
    )
    .leftJoin(
      countConfirmedByUser,
      eq(countConfirmedByUser.id, inventoryCounts.confirmedBy)
    )
    .where(where)
    .orderBy(desc(inventoryCounts.createdAt), desc(inventoryCounts.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const ids = countRows.map((row) => row.id)

  const lines =
    ids.length > 0
      ? await db
          .select({
            id: inventoryCountItems.id,
            countId: inventoryCountItems.countId,
            productId: inventoryCountItems.productId,
            productName: products.name,
            productSku: products.sku,
            variantId: inventoryCountItems.variantId,
            color: productVariants.color,
            size: productVariants.size,
            systemStock: inventoryCountItems.systemStock,
            countedStock: inventoryCountItems.countedStock,
            discrepancyReason: inventoryCountItems.discrepancyReason,
          })
          .from(inventoryCountItems)
          .innerJoin(products, eq(products.id, inventoryCountItems.productId))
          .leftJoin(
            productVariants,
            eq(productVariants.id, inventoryCountItems.variantId)
          )
          .where(inArray(inventoryCountItems.countId, ids))
          .orderBy(asc(inventoryCountItems.id))
      : []

  const totalRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(inventoryCounts)
    .where(where)

  return {
    rows: countRows.map((row) => ({
      ...row,
      status: toCountStatus(row.status),
      lineCount: Number(row.lineCount ?? 0),
      discrepancyCount: Number(row.discrepancyCount ?? 0),
      lines: lines
        .filter((line) => line.countId === row.id)
        .map((line) => ({
          id: line.id,
          productId: line.productId,
          productName: line.productName,
          productSku: line.productSku,
          variantId: line.variantId,
          variantLabel: variantLabel(line.color, line.size),
          systemStock: Number(line.systemStock),
          countedStock: Number(line.countedStock),
          discrepancyReason: line.discrepancyReason,
          delta: Number(line.countedStock) - Number(line.systemStock),
        })),
    })),
    total: Number(totalRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export function createCountRepository(
  input: {
    warehouseId: number
    note?: string | null
    confirm?: boolean
    items: Array<{
      productId: number
      variantId: number | null
      countedStock: number
      discrepancyReason?: string | null
    }>
  },
  actorId: number
) {
  return db.transaction((tx) => {
    const warehouse = tx
      .select({ id: warehouses.id, isActive: warehouses.isActive })
      .from(warehouses)
      .where(eq(warehouses.id, input.warehouseId))
      .get()

    if (!warehouse || !warehouse.isActive) {
      throw new Error("WAREHOUSE_NOT_FOUND")
    }

    if (input.items.length === 0) throw new Error("COUNT_EMPTY")

    const seen = new Set<string>()
    const prepared: Array<{
      productId: number
      variantId: number | null
      productName: string
      systemStock: number
      countedStock: number
      discrepancyReason: string | null
    }> = []

    for (const item of input.items) {
      const key = `${item.productId}:${item.variantId ?? "base"}`
      if (seen.has(key)) throw new Error("COUNT_DUPLICATE_ITEM")
      seen.add(key)

      const product = tx
        .select({ id: products.id, name: products.name })
        .from(products)
        .where(
          and(eq(products.id, item.productId), isNull(products.deletedAt))
        )
        .get()

      if (!product) throw new Error("PRODUCT_NOT_FOUND")

      if (item.variantId !== null) {
        const variant = tx
          .select({
            id: productVariants.id,
            productId: productVariants.productId,
          })
          .from(productVariants)
          .where(eq(productVariants.id, item.variantId))
          .get()

        if (!variant || variant.productId !== item.productId) {
          throw new Error("VARIANT_NOT_FOUND")
        }
      }

      const systemStock = getWarehouseStockLevelTx(
        tx,
        input.warehouseId,
        item.productId,
        item.variantId
      )

      const reason = normalizeReason(item.discrepancyReason)
      if (systemStock !== item.countedStock && !reason) {
        throw new Error("DISCREPANCY_REASON_REQUIRED")
      }

      prepared.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name,
        systemStock,
        countedStock: item.countedStock,
        discrepancyReason: reason,
      })
    }

    const now = new Date()

    const countId = tx
      .insert(inventoryCounts)
      .values({
        warehouseId: input.warehouseId,
        status: "pending",
        note: input.note?.trim() || null,
        createdBy: actorId,
        createdAt: now,
      })
      .returning({ id: inventoryCounts.id })
      .get().id

    tx.insert(inventoryCountItems)
      .values(
        prepared.map((line) => ({
          countId,
          productId: line.productId,
          variantId: line.variantId,
          systemStock: line.systemStock,
          countedStock: line.countedStock,
          discrepancyReason: line.discrepancyReason,
          createdAt: now,
        }))
      )
      .run()

    if (input.confirm) {
      confirmCountTx(tx, countId, actorId)
    }

    return { id: countId, lineCount: prepared.length }
  })
}

function confirmCountTx(tx: DbTx, countId: number, actorId: number) {
  const count = tx
    .select({
      id: inventoryCounts.id,
      warehouseId: inventoryCounts.warehouseId,
      status: inventoryCounts.status,
    })
    .from(inventoryCounts)
    .where(eq(inventoryCounts.id, countId))
    .get()

  if (!count) throw new Error("COUNT_NOT_FOUND")
  if (count.status !== "pending") throw new Error("COUNT_ALREADY_PROCESSED")

  const claimed = tx
    .update(inventoryCounts)
    .set({
      status: "confirmed",
      confirmedBy: actorId,
      confirmedAt: new Date(),
    })
    .where(
      and(
        eq(inventoryCounts.id, countId),
        eq(inventoryCounts.status, "pending")
      )
    )
    .run()

  if (claimed.changes !== 1) throw new Error("COUNT_ALREADY_PROCESSED")

  const lines = tx
    .select({
      id: inventoryCountItems.id,
      productId: inventoryCountItems.productId,
      variantId: inventoryCountItems.variantId,
      systemStock: inventoryCountItems.systemStock,
      countedStock: inventoryCountItems.countedStock,
      discrepancyReason: inventoryCountItems.discrepancyReason,
      productName: products.name,
    })
    .from(inventoryCountItems)
    .innerJoin(products, eq(products.id, inventoryCountItems.productId))
    .where(eq(inventoryCountItems.countId, countId))
    .all()

  const now = new Date()

  for (const line of lines) {
    const variantId = line.variantId ?? null
    const currentSystem = getWarehouseStockLevelTx(
      tx,
      count.warehouseId,
      line.productId,
      variantId
    )
    const delta = Number(line.countedStock) - currentSystem

    tx.update(inventoryCountItems)
      .set({
        systemStock: currentSystem,
        discrepancyReason:
          delta === 0 ? null : normalizeReason(line.discrepancyReason),
      })
      .where(eq(inventoryCountItems.id, line.id))
      .run()

    if (delta === 0) continue

    const aggregateBefore = currentAggregateStockTx(
      tx,
      line.productId,
      variantId
    )
    const aggregateAfter = aggregateBefore + delta

    const warehouse = tx
      .select({ isDefault: warehouses.isDefault })
      .from(warehouses)
      .where(eq(warehouses.id, count.warehouseId))
      .get()

    applyStockChangeTx(tx, {
      productId: line.productId,
      variantId,
      before: aggregateBefore,
      after: aggregateAfter,
      reason: `COUNT_${countId}`,
      sourceType: "count",
      sourceId: countId,
      actorId,
      warehouseId: count.warehouseId,
      warehouseInitialStock: warehouse?.isDefault
        ? aggregateBefore
        : currentSystem,
      metadata: {
        countedStock: line.countedStock,
        discrepancyReason: line.discrepancyReason,
      },
    })

    tx.insert(inventoryLogs)
      .values({
        productId: line.productId,
        beforeStock: aggregateBefore,
        afterStock: aggregateAfter,
        reason: `COUNT_${countId}`,
        createdAt: now,
      })
      .run()

    if (variantId !== null) {
      onVariantInventoryAdjustedTx(tx, {
        productId: line.productId,
        variantId,
        productName: line.productName,
        before: aggregateBefore,
        after: aggregateAfter,
        mode: "set",
      })
    } else {
      onInventoryAdjustedTx(tx, {
        productId: line.productId,
        productName: line.productName,
        before: aggregateBefore,
        after: aggregateAfter,
        mode: "set",
      })
    }
  }

  tx.insert(adminLogs)
    .values({
      adminId: actorId,
      action: "INVENTORY_COUNT_CONFIRMED",
      entity: "inventory_count",
      entityId: countId,
      description: `شمارش موجودی #${countId} تأیید و ${lines.length} ردیف بررسی شد.`,
      metadata: JSON.stringify({
        warehouseId: count.warehouseId,
        lineCount: lines.length,
      }),
      createdAt: now,
    })
    .run()

  return { id: countId }
}

export function confirmCountRepository(countId: number, actorId: number) {
  return db.transaction((tx) => confirmCountTx(tx, countId, actorId))
}

/* ==========================================================================
   HISTORY / DISCREPANCIES
   ========================================================================== */

export async function getMovementHistoryRepository(
  productId?: number,
  limit = 200
) {
  const conditions: SQL[] = []

  if (productId) {
    conditions.push(eq(inventoryMovements.productId, productId))
  }

  return db
    .select({
      id: inventoryMovements.id,
      productId: inventoryMovements.productId,
      productName: products.name,
      productSku: products.sku,
      variantId: inventoryMovements.variantId,
      color: productVariants.color,
      size: productVariants.size,
      warehouseName: warehouses.name,
      beforeStock: inventoryMovements.beforeStock,
      afterStock: inventoryMovements.afterStock,
      delta: inventoryMovements.delta,
      reason: inventoryMovements.reason,
      sourceType: inventoryMovements.sourceType,
      sourceId: inventoryMovements.sourceId,
      actorName: users.name,
      createdAt: inventoryMovements.createdAt,
    })
    .from(inventoryMovements)
    .innerJoin(products, eq(products.id, inventoryMovements.productId))
    .leftJoin(
      productVariants,
      eq(productVariants.id, inventoryMovements.variantId)
    )
    .leftJoin(warehouses, eq(warehouses.id, inventoryMovements.warehouseId))
    .leftJoin(users, eq(users.id, inventoryMovements.actorId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id))
    .limit(limit)
}

export async function getDiscrepancyRepository(limit = 100) {
  return db
    .select({
      id: inventoryCountItems.id,
      countId: inventoryCountItems.countId,
      warehouseName: warehouses.name,
      productId: inventoryCountItems.productId,
      productName: products.name,
      productSku: products.sku,
      variantId: inventoryCountItems.variantId,
      color: productVariants.color,
      size: productVariants.size,
      systemStock: inventoryCountItems.systemStock,
      countedStock: inventoryCountItems.countedStock,
      discrepancyReason: inventoryCountItems.discrepancyReason,
      createdAt: inventoryCountItems.createdAt,
    })
    .from(inventoryCountItems)
    .innerJoin(
      inventoryCounts,
      eq(inventoryCounts.id, inventoryCountItems.countId)
    )
    .innerJoin(warehouses, eq(warehouses.id, inventoryCounts.warehouseId))
    .innerJoin(products, eq(products.id, inventoryCountItems.productId))
    .leftJoin(
      productVariants,
      eq(productVariants.id, inventoryCountItems.variantId)
    )
    .where(
      sql`${inventoryCountItems.systemStock} <> ${inventoryCountItems.countedStock}`
    )
    .orderBy(desc(inventoryCountItems.createdAt), desc(inventoryCountItems.id))
    .limit(limit)
}

/**
 * Dedicated adjustment entry point for Phase 4. Every manual stock change goes
 * through the warehouse ledger and is attributed to the acting employee.
 */
export function adjustWarehouseStockRepository(
  input: {
    warehouseId?: number | null
    productId: number
    variantId?: number | null
    mode: "set" | "increment" | "decrement"
    quantity: number
    reason?: string | null
  },
  actorId: number
) {
  return db.transaction((tx) => {
    const warehouseId =
      input.warehouseId ??
      tx
        .select({ id: warehouses.id })
        .from(warehouses)
        .where(and(eq(warehouses.isDefault, true), eq(warehouses.isActive, true)))
        .get()?.id

    if (!warehouseId) throw new Error("WAREHOUSE_NOT_FOUND")

    const variantId = input.variantId ?? null

    const product = tx
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(and(eq(products.id, input.productId), isNull(products.deletedAt)))
      .get()

    if (!product) throw new Error("PRODUCT_NOT_FOUND")

    if (variantId !== null) {
      const variant = tx
        .select({ id: productVariants.id, productId: productVariants.productId })
        .from(productVariants)
        .where(eq(productVariants.id, variantId))
        .get()

      if (!variant || variant.productId !== input.productId) {
        throw new Error("VARIANT_NOT_FOUND")
      }
    }

    const systemStock = getWarehouseStockLevelTx(
      tx,
      warehouseId,
      input.productId,
      variantId
    )

    const nextWarehouseStock =
      input.mode === "set"
        ? input.quantity
        : input.mode === "increment"
          ? systemStock + input.quantity
          : systemStock - input.quantity

    if (nextWarehouseStock < 0) throw new Error("INVENTORY_NEGATIVE_STOCK")

    const delta = nextWarehouseStock - systemStock

    if (delta === 0) throw new Error("INVENTORY_NO_CHANGE")

    const aggregateBefore = currentAggregateStockTx(
      tx,
      input.productId,
      variantId
    )
    const aggregateAfter = aggregateBefore + delta

    if (aggregateAfter < 0) throw new Error("INVENTORY_NEGATIVE_STOCK")

    const warehouse = tx
      .select({ isDefault: warehouses.isDefault })
      .from(warehouses)
      .where(eq(warehouses.id, warehouseId))
      .get()

    applyStockChangeTx(tx, {
      productId: input.productId,
      variantId,
      before: aggregateBefore,
      after: aggregateAfter,
      reason: input.reason?.trim() || `ADJUSTMENT_${input.mode}`,
      sourceType: "adjustment",
      actorId,
      warehouseId,
      warehouseInitialStock: warehouse?.isDefault
        ? aggregateBefore
        : systemStock,
      metadata: { mode: input.mode, quantity: input.quantity },
    })

    tx.insert(inventoryLogs)
      .values({
        productId: input.productId,
        beforeStock: aggregateBefore,
        afterStock: aggregateAfter,
        reason: input.reason?.trim() || input.mode,
        createdAt: new Date(),
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "INVENTORY_ADJUSTED",
        entity: "product",
        entityId: input.productId,
        description: `موجودی «${product.name}» از ${aggregateBefore} به ${aggregateAfter} تغییر کرد.`,
        metadata: JSON.stringify({
          before: aggregateBefore,
          after: aggregateAfter,
          warehouseId,
          variantId,
          reason: input.reason ?? input.mode,
        }),
        createdAt: new Date(),
      })
      .run()

    if (variantId !== null) {
      onVariantInventoryAdjustedTx(tx, {
        productId: input.productId,
        variantId,
        productName: product.name,
        before: aggregateBefore,
        after: aggregateAfter,
        mode: input.mode === "decrement" ? "decrement" : input.mode,
      })
    } else {
      onInventoryAdjustedTx(tx, {
        productId: input.productId,
        productName: product.name,
        before: aggregateBefore,
        after: aggregateAfter,
        mode: input.mode,
      })
    }

    return {
      before: systemStock,
      after: nextWarehouseStock,
      aggregateBefore,
      aggregateAfter,
      warehouseId,
    }
  })
}

/* Re-exported for service helpers that need raw ledger writes. */
export { insertInventoryMovementTx }
