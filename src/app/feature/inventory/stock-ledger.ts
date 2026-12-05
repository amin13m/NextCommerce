import { and, eq, isNull } from "drizzle-orm"

import { db } from "@/db"
import {
  inventoryMovements,
  productVariants,
  products,
  warehouseStock,
  warehouses,
} from "@/db/schema"

export type InventoryTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0]

export type StockSourceType =
  | "order"
  | "cancellation"
  | "adjustment"
  | "receiving"
  | "count"
  | "variant"
  | "transfer"

type LedgerInput = {
  warehouseId?: number | null
  productId: number
  variantId?: number | null
  beforeStock: number
  afterStock: number
  reason: string
  sourceType: StockSourceType
  sourceId?: number | null
  actorId?: number | null
  metadata?: Record<string, unknown> | null
}

/**
 * Returns the active default warehouse, creating it if this database predates
 * Phase 4. Callers are always inside a transaction.
 */
export function getDefaultWarehouseIdTx(tx: InventoryTransaction): number {
  const existing = tx
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(and(eq(warehouses.isDefault, true), eq(warehouses.isActive, true)))
    .get()

  if (existing) return existing.id

  const anyActive = tx
    .select({ id: warehouses.id })
    .from(warehouses)
    .where(eq(warehouses.isActive, true))
    .get()

  if (anyActive) {
    tx.update(warehouses)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(eq(warehouses.id, anyActive.id))
      .run()

    return anyActive.id
  }

  const inserted = tx
    .insert(warehouses)
    .values({
      name: "انبار مرکزی",
      code: `MAIN-${Date.now()}`,
      isActive: true,
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning({ id: warehouses.id })
    .get()

  return inserted.id
}

export function currentAggregateStockTx(
  tx: InventoryTransaction,
  productId: number,
  variantId: number | null
): number {
  if (variantId !== null) {
    const variant = tx
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .get()

    return Number(variant?.stock ?? 0)
  }

  const product = tx
    .select({ stock: products.stock })
    .from(products)
    .where(eq(products.id, productId))
    .get()

  return Number(product?.stock ?? 0)
}

/**
 * Ensures a warehouse stock row exists. Newly created products/variants can
 * appear after the initial backfill; their aggregate stock becomes the initial
 * default-warehouse allocation.
 */
export function ensureWarehouseStockTx(
  tx: InventoryTransaction,
  input: {
    warehouseId?: number | null
    productId: number
    variantId?: number | null
    initialStock?: number
  }
): number {
  const warehouseId =
    input.warehouseId ?? getDefaultWarehouseIdTx(tx)
  const variantId = input.variantId ?? null

  const existing = tx
    .select({ id: warehouseStock.id, stock: warehouseStock.stock })
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, warehouseId),
        eq(warehouseStock.productId, input.productId),
        variantId === null
          ? isNull(warehouseStock.variantId)
          : eq(warehouseStock.variantId, variantId)
      )
    )
    .get()

  if (existing) return existing.id

  const initial =
    input.initialStock ??
    currentAggregateStockTx(tx, input.productId, variantId)

  const created = tx
    .insert(warehouseStock)
    .values({
      warehouseId,
      productId: input.productId,
      variantId,
      stock: Math.max(0, initial),
      updatedAt: new Date(),
    })
    .returning({ id: warehouseStock.id })
    .get()

  return created.id
}

/**
 * Applies a delta to a warehouse allocation and appends an immutable ledger
 * row. The conditional update prevents two concurrent operations from applying
 * the same delta twice.
 */
export function applyWarehouseDeltaTx(
  tx: InventoryTransaction,
  input: {
    warehouseId?: number | null
    productId: number
    variantId?: number | null
    delta: number
    reason: string
    sourceType: StockSourceType
    sourceId?: number | null
    actorId?: number | null
    metadata?: Record<string, unknown> | null
  }
) {
  const warehouseId =
    input.warehouseId ?? getDefaultWarehouseIdTx(tx)
  const variantId = input.variantId ?? null

  ensureWarehouseStockTx(tx, {
    warehouseId,
    productId: input.productId,
    variantId,
  })

  const row = tx
    .select({ id: warehouseStock.id, stock: warehouseStock.stock })
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, warehouseId),
        eq(warehouseStock.productId, input.productId),
        variantId === null
          ? isNull(warehouseStock.variantId)
          : eq(warehouseStock.variantId, variantId)
      )
    )
    .get()

  if (!row) throw new Error("WAREHOUSE_STOCK_NOT_FOUND")

  const before = Number(row.stock)
  const after = before + input.delta

  if (after < 0) throw new Error("WAREHOUSE_STOCK_NEGATIVE")

  const updated = tx
    .update(warehouseStock)
    .set({ stock: after, updatedAt: new Date() })
    .where(
      and(
        eq(warehouseStock.id, row.id),
        eq(warehouseStock.stock, before)
      )
    )
    .run()

  if (updated.changes !== 1) throw new Error("WAREHOUSE_STOCK_CONFLICT")

  return {
    warehouseId,
    before,
    after,
  }
}

/**
 * Sets a warehouse allocation to an absolute counted value. Used by physical
 * counting, where the difference from the current allocation is the adjustment.
 */
export function setWarehouseStockTx(
  tx: InventoryTransaction,
  input: {
    warehouseId: number
    productId: number
    variantId?: number | null
    stock: number
  }
) {
  const variantId = input.variantId ?? null

  ensureWarehouseStockTx(tx, {
    warehouseId: input.warehouseId,
    productId: input.productId,
    variantId,
  })

  const row = tx
    .select({ id: warehouseStock.id, stock: warehouseStock.stock })
    .from(warehouseStock)
    .where(
      and(
        eq(warehouseStock.warehouseId, input.warehouseId),
        eq(warehouseStock.productId, input.productId),
        variantId === null
          ? isNull(warehouseStock.variantId)
          : eq(warehouseStock.variantId, variantId)
      )
    )
    .get()

  if (!row) throw new Error("WAREHOUSE_STOCK_NOT_FOUND")

  const before = Number(row.stock)
  const after = Math.max(0, input.stock)

  const updated = tx
    .update(warehouseStock)
    .set({ stock: after, updatedAt: new Date() })
    .where(
      and(
        eq(warehouseStock.id, row.id),
        eq(warehouseStock.stock, before)
      )
    )
    .run()

  if (updated.changes !== 1) throw new Error("WAREHOUSE_STOCK_CONFLICT")

  return { before, after }
}

export function insertInventoryMovementTx(
  tx: InventoryTransaction,
  input: LedgerInput
) {
  tx.insert(inventoryMovements)
    .values({
      warehouseId: input.warehouseId ?? null,
      productId: input.productId,
      variantId: input.variantId ?? null,
      beforeStock: input.beforeStock,
      afterStock: input.afterStock,
      delta: input.afterStock - input.beforeStock,
      reason: input.reason.slice(0, 200),
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? null,
      actorId: input.actorId ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      createdAt: new Date(),
    })
    .run()
}

/**
 * Updates the aggregate product/variant stock and its default-warehouse mirror
 * together. Callers must already have validated that the result is not negative.
 */
export function applyStockChangeTx(
  tx: InventoryTransaction,
  input: {
    productId: number
    variantId?: number | null
    before: number
    after: number
    reason: string
    sourceType: StockSourceType
    sourceId?: number | null
    actorId?: number | null
    warehouseId?: number | null
    metadata?: Record<string, unknown> | null
    /**
     * Initial value for a lazily-created warehouse allocation. The default
     * warehouse inherits the aggregate so existing single-warehouse data keeps
     * working; a newly added secondary warehouse starts from zero.
     */
    warehouseInitialStock?: number
  }
) {
  const variantId = input.variantId ?? null

  /*
   * Create the warehouse row from the pre-change aggregate before the
   * aggregate is updated, otherwise a lazily-created row would start at the
   * new value and the delta would be applied twice.
   */
  ensureWarehouseStockTx(tx, {
    warehouseId: input.warehouseId,
    productId: input.productId,
    variantId,
    initialStock: input.warehouseInitialStock ?? input.before,
  })

  if (variantId !== null) {
    const updated = tx
      .update(productVariants)
      .set({ stock: input.after, updatedAt: new Date() })
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.stock, input.before)
        )
      )
      .run()

    if (updated.changes !== 1) throw new Error("INVENTORY_CONFLICT")
  } else {
    const updated = tx
      .update(products)
      .set({ stock: input.after, updatedAt: new Date() })
      .where(
        and(eq(products.id, input.productId), eq(products.stock, input.before))
      )
      .run()

    if (updated.changes !== 1) throw new Error("INVENTORY_CONFLICT")
  }

  const warehouse = applyWarehouseDeltaTx(tx, {
    warehouseId: input.warehouseId,
    productId: input.productId,
    variantId,
    delta: input.after - input.before,
    reason: input.reason,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    actorId: input.actorId,
    metadata: input.metadata,
  })

  insertInventoryMovementTx(tx, {
    warehouseId: warehouse.warehouseId,
    productId: input.productId,
    variantId,
    beforeStock: input.before,
    afterStock: input.after,
    reason: input.reason,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    actorId: input.actorId,
    metadata: input.metadata,
  })

  return warehouse
}
