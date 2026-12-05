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
import { inventoryLogs, products } from "@/db/schema"

import type {
  AdjustStockInput,
  InventoryListQuery,
} from "./types"
import { adjustWarehouseStockRepository } from "./operations-repository"

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getInventoryRepository(
  query: InventoryListQuery,
  lowStockThreshold = 10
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
        lte(products.stock, lowStockThreshold)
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

export async function getInventorySummaryRepository(
  lowStockThreshold = 10
) {
  const rows = await db
    .select({
      totalProducts: sql<number>`COUNT(*)`,
      totalUnits: sql<number>`COALESCE(SUM(${products.stock}), 0)`,
      lowStock: sql<number>`COALESCE(SUM(CASE WHEN ${products.stock} > 0 AND ${products.stock} <= ${lowStockThreshold} THEN 1 ELSE 0 END), 0)`,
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
  const result = adjustWarehouseStockRepository(
    {
      warehouseId: input.warehouseId ?? null,
      productId: input.productId,
      variantId: input.variantId ?? null,
      mode: input.mode,
      quantity: input.quantity,
      reason: input.reason,
    },
    adminId
  )

  return {
    product: {
      id: input.productId,
      before: result.before,
    },
    before: result.aggregateBefore,
    after: result.aggregateAfter,
  }
}
