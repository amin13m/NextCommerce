import { eq } from "drizzle-orm"

import { db } from "@/db"
import {
  fulfillments,
  inventoryLogs,
  orderItems,
  productVariants,
  products,
  warehouses,
} from "@/db/schema"

import { applyStockChangeTx } from "@/app/feature/inventory/stock-ledger"
import {
  onInventoryAdjustedTx,
  onVariantInventoryAdjustedTx,
} from "@/app/feature/tasks/events"

export type OrderTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0]

/**
 * Restores stock for an order that still holds a reservation. Callers must
 * clear `stockReserved` in the same transaction so cancellation can never
 * restock the same order twice. The default-warehouse allocation is restored
 * alongside the aggregate stock.
 */
export function restoreCancelledStock(
  tx: OrderTransaction,
  orderId: number,
  actorId?: number | null
) {
  const items = tx
    .select({
      productId: orderItems.productId,
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .all()

  /*
   * Restore into the warehouse that was actually fulfilling the order. An
   * assignment can move the reservation to a secondary warehouse, so restoring
   * blindly into the default warehouse would leave the operational warehouse
   * short after a cancellation.
   */
  const fulfillment = tx
    .select({ warehouseId: fulfillments.warehouseId })
    .from(fulfillments)
    .where(eq(fulfillments.orderId, orderId))
    .get()

  const warehouseId = fulfillment?.warehouseId ?? null
  const warehouse = warehouseId
    ? tx
        .select({ isDefault: warehouses.isDefault })
        .from(warehouses)
        .where(eq(warehouses.id, warehouseId))
        .get()
    : null

  for (const item of items) {
    if (item.variantId !== null) {
      const variant = tx
        .select({
          stock: productVariants.stock,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(eq(productVariants.id, item.variantId))
        .get()

      if (variant) {
        const before = Number(variant.stock ?? 0)
        const after = before + item.quantity

        applyStockChangeTx(tx, {
          productId: item.productId,
          variantId: item.variantId,
          before,
          after,
          reason: `CANCEL_ORDER_${orderId}`,
          sourceType: "cancellation",
          sourceId: orderId,
          actorId: actorId ?? null,
          warehouseId,
          warehouseInitialStock:
            warehouseId && !warehouse?.isDefault ? 0 : before,
        })

        tx.insert(inventoryLogs)
          .values({
            productId: item.productId,
            beforeStock: before,
            afterStock: after,
            reason: `CANCEL_ORDER_${orderId}`,
            createdAt: new Date(),
          })
          .run()

        onVariantInventoryAdjustedTx(tx, {
          productId: item.productId,
          variantId: item.variantId,
          productName: variant.productName,
          before,
          after,
          mode: "increment",
          suppressReceiveTask: true,
        })
        continue
      }
    }

    const product = tx
      .select({ stock: products.stock, name: products.name })
      .from(products)
      .where(eq(products.id, item.productId))
      .get()

    if (!product) continue

    const before = Number(product.stock)
    const after = before + item.quantity

    applyStockChangeTx(tx, {
      productId: item.productId,
      variantId: null,
      before,
      after,
      reason: `CANCEL_ORDER_${orderId}`,
      sourceType: "cancellation",
      sourceId: orderId,
      actorId: actorId ?? null,
      warehouseId,
      warehouseInitialStock:
        warehouseId && !warehouse?.isDefault ? 0 : before,
    })

    tx.insert(inventoryLogs)
      .values({
        productId: item.productId,
        beforeStock: before,
        afterStock: after,
        reason: `CANCEL_ORDER_${orderId}`,
        createdAt: new Date(),
      })
      .run()

    onInventoryAdjustedTx(tx, {
      productId: item.productId,
      productName: product.name,
      before,
      after,
      mode: "increment",
      suppressReceiveTask: true,
    })
  }
}
