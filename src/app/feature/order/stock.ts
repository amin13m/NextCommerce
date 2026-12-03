import { eq } from "drizzle-orm"

import { db } from "@/db"
import {
  inventoryLogs,
  orderItems,
  productVariants,
  products,
} from "@/db/schema"

export type OrderTransaction = Parameters<
  Parameters<typeof db.transaction>[0]
>[0]

/**
 * Restores stock for an order that still holds a reservation. Callers must
 * clear `stockReserved` in the same transaction so cancellation can never
 * restock the same order twice.
 */
export function restoreCancelledStock(
  tx: OrderTransaction,
  orderId: number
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

  for (const item of items) {
    if (item.variantId !== null) {
      const variant = tx
        .select({ stock: productVariants.stock })
        .from(productVariants)
        .where(eq(productVariants.id, item.variantId))
        .get()

      if (variant) {
        const before = variant.stock ?? 0
        const after = before + item.quantity

        tx.update(productVariants)
          .set({ stock: after })
          .where(eq(productVariants.id, item.variantId))
          .run()

        tx.insert(inventoryLogs)
          .values({
            productId: item.productId,
            beforeStock: before,
            afterStock: after,
            reason: `CANCEL_ORDER_${orderId}`,
            createdAt: new Date(),
          })
          .run()
        continue
      }
    }

    const product = tx
      .select({ stock: products.stock })
      .from(products)
      .where(eq(products.id, item.productId))
      .get()

    if (!product) continue

    const before = product.stock
    const after = before + item.quantity

    tx.update(products)
      .set({ stock: after })
      .where(eq(products.id, item.productId))
      .run()

    tx.insert(inventoryLogs)
      .values({
        productId: item.productId,
        beforeStock: before,
        afterStock: after,
        reason: `CANCEL_ORDER_${orderId}`,
        createdAt: new Date(),
      })
      .run()
  }
}
