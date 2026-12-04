import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNull,
  like,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  inventoryLogs,
  products,
} from "@/db/schema"

import type {
  AdjustStockInput,
  InventoryListQuery,
} from "./types"

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getInventoryRepository(
  query: InventoryListQuery
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 50)

  const conditions: SQL[] = [isNull(products.deletedAt)]

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`

    conditions.push(
      or(
        like(products.name, term),
        like(products.sku, term)
      ) as SQL
    )
  }

  if (query.filter === "out") {
    conditions.push(lte(products.stock, 0))
  } else if (query.filter === "low") {
    conditions.push(
      and(
        gte(products.stock, 1),
        lte(products.stock, 10)
      ) as SQL
    )
  } else if (query.filter === "in") {
    conditions.push(gte(products.stock, 1))
  }

  const where = and(...conditions)

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
      status: products.status,
    })
    .from(products)
    .where(where)
    .orderBy(asc(products.stock), asc(products.name))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(products)
    .where(where)

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

/* ==========================================================================
   SUMMARY
   ========================================================================== */

export async function getInventorySummaryRepository() {
  const rows = await db
    .select({
      totalProducts: sql<number>`COUNT(*)`,
      totalUnits: sql<number>`COALESCE(SUM(${products.stock}), 0)`,
      lowStock: sql<number>`COALESCE(SUM(CASE WHEN ${products.stock} > 0 AND ${products.stock} <= 10 THEN 1 ELSE 0 END), 0)`,
      outOfStock: sql<number>`COALESCE(SUM(CASE WHEN ${products.stock} <= 0 THEN 1 ELSE 0 END), 0)`,
    })
    .from(products)
    .where(isNull(products.deletedAt))

  return rows[0]
}

/* ==========================================================================
   HISTORY
   ========================================================================== */

export async function getInventoryLogsRepository(
  productId: number,
  limit = 100
) {
  return db
    .select({
      id: inventoryLogs.id,
      beforeStock: inventoryLogs.beforeStock,
      afterStock: inventoryLogs.afterStock,
      reason: inventoryLogs.reason,
      createdAt: inventoryLogs.createdAt,
    })
    .from(inventoryLogs)
    .where(eq(inventoryLogs.productId, productId))
    .orderBy(
      desc(inventoryLogs.createdAt),
      desc(inventoryLogs.id)
    )
    .limit(limit)
}

/* ==========================================================================
   ADJUST
   ========================================================================== */

export async function adjustStockRepository(
  input: AdjustStockInput,
  adminId: number
) {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        stock: products.stock,
      })
      .from(products)
      .where(
        and(
          eq(products.id, input.productId),
          isNull(products.deletedAt)
        )
      )
      .get()

    if (!current) {
      throw new Error("INVENTORY_PRODUCT_NOT_FOUND")
    }

    const before = Number(current.stock)

    const after =
      input.mode === "set"
        ? input.quantity
        : input.mode === "increment"
          ? before + input.quantity
          : before - input.quantity

    if (after < 0) {
      throw new Error("INVENTORY_NEGATIVE_STOCK")
    }

    if (after === before) {
      throw new Error("INVENTORY_NO_CHANGE")
    }

    /*
     * Conditional update guards against a concurrent adjustment that changed
     * the stock between the read and the write.
     */
    const result = tx
      .update(products)
      .set({
        stock: after,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(products.id, input.productId),
          eq(products.stock, before)
        )
      )
      .run()

    if (result.changes !== 1) {
      throw new Error("INVENTORY_CONFLICT")
    }

    tx.insert(inventoryLogs)
      .values({
        productId: input.productId,
        beforeStock: before,
        afterStock: after,
        reason: input.reason || input.mode,
        createdAt: new Date(),
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "INVENTORY_ADJUSTED",
        entity: "product",
        entityId: input.productId,
        description: `موجودی «${current.name}» از ${before} به ${after} تغییر کرد.`,
        metadata: JSON.stringify({
          before: { stock: before },
          after: { stock: after },
          reason: input.reason || input.mode,
        }),
      })
      .run()

    return {
      product: current,
      before,
      after,
    }
  })
}
