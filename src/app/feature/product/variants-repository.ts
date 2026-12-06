import { and, asc, eq, isNull, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  inventoryMovements,
  productVariants,
  products,
} from "@/db/schema"

import { applyStockChangeTx } from "@/app/feature/inventory/stock-ledger"
import {
  onVariantDeactivatedTx,
  onVariantInventoryAdjustedTx,
} from "@/app/feature/tasks/events"

type VariantInput = {
  sku: string
  color?: string | null
  size?: string | null
  price?: number | null
  stock?: number
  imageUrl?: string | null
  isActive?: boolean
}

export async function getVariantsForProductRepository(productId: number) {
  return db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      color: productVariants.color,
      size: productVariants.size,
      price: productVariants.price,
      stock: productVariants.stock,
      isActive: productVariants.isActive,
      imageUrl: productVariants.imageUrl,
      createdAt: productVariants.createdAt,
      updatedAt: productVariants.updatedAt,
    })
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .orderBy(asc(productVariants.id))
}

export async function getVariantStockHistoryRepository(variantId: number) {
  return db
    .select({
      id: inventoryMovements.id,
      beforeStock: inventoryMovements.beforeStock,
      afterStock: inventoryMovements.afterStock,
      delta: inventoryMovements.delta,
      reason: inventoryMovements.reason,
      sourceType: inventoryMovements.sourceType,
      createdAt: inventoryMovements.createdAt,
    })
    .from(inventoryMovements)
    .where(eq(inventoryMovements.variantId, variantId))
    .orderBy(sql`${inventoryMovements.createdAt} DESC`, sql`${inventoryMovements.id} DESC`)
    .limit(50)
}

export function createVariantRepository(
  productId: number,
  input: VariantInput,
  actorId: number
) {
  return db.transaction((tx) => {
    const product = tx
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
      })
      .from(products)
      .where(and(eq(products.id, productId), isNull(products.deletedAt)))
      .get()

    if (!product) throw new Error("PRODUCT_NOT_FOUND")

    const duplicate = tx
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.sku, input.sku.trim()))
      .get()

    if (duplicate) throw new Error("VARIANT_SKU_DUPLICATE")

    const now = new Date()
    const stock = Math.max(0, input.stock ?? 0)

    const variantId = tx
      .insert(productVariants)
      .values({
        productId,
        sku: input.sku.trim(),
        color: input.color?.trim() || null,
        size: input.size?.trim() || null,
        price: input.price ?? null,
        /*
         * Insert at zero and let the stock ledger apply the opening quantity so
         * the aggregate update and default-warehouse mirror stay in sync.
         */
        stock: 0,
        isActive: input.isActive ?? true,
        imageUrl: input.imageUrl?.trim() || null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: productVariants.id })
      .get().id

    if (stock > 0) {
      applyStockChangeTx(tx, {
        productId,
        variantId,
        before: 0,
        after: stock,
        reason: `VARIANT_${variantId}_CREATED`,
        sourceType: "variant",
        sourceId: variantId,
        actorId,
        metadata: { initial: true },
      })

      onVariantInventoryAdjustedTx(tx, {
        productId,
        variantId,
        productName: product.name,
        before: 0,
        after: stock,
        mode: "increment",
      })
    }

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "PRODUCT_VARIANT_CREATED",
        entity: "product_variant",
        entityId: variantId,
        description: `تنوع «${input.sku}» برای محصول «${product.name}» ایجاد شد.`,
        metadata: JSON.stringify({
          productId,
          stock,
          color: input.color ?? null,
          size: input.size ?? null,
          price: input.price ?? null,
        }),
        createdAt: now,
      })
      .run()

    return { id: variantId }
  })
}

export function updateVariantRepository(
  productId: number,
  variantId: number,
  input: VariantInput,
  actorId: number
) {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        isActive: productVariants.isActive,
      })
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
      .get()

    if (!current || current.productId !== productId) {
      throw new Error("VARIANT_NOT_FOUND")
    }

    const duplicate = tx
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(
        and(
          eq(productVariants.sku, input.sku.trim()),
          sql`${productVariants.id} <> ${variantId}`
        )
      )
      .get()

    if (duplicate) throw new Error("VARIANT_SKU_DUPLICATE")

    tx.update(productVariants)
      .set({
        sku: input.sku.trim(),
        color: input.color?.trim() || null,
        size: input.size?.trim() || null,
        price: input.price ?? null,
        isActive: input.isActive ?? current.isActive,
        imageUrl: input.imageUrl?.trim() || null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.productId, productId)
        )
      )
      .run()

    if (current.isActive && input.isActive === false) {
      onVariantDeactivatedTx(tx, {
        productId,
        variantId,
        actorId,
      })
    }

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: "PRODUCT_VARIANT_UPDATED",
        entity: "product_variant",
        entityId: variantId,
        description: `تنوع «${input.sku}» ویرایش شد.`,
        metadata: JSON.stringify({
          productId,
          color: input.color ?? null,
          size: input.size ?? null,
          price: input.price ?? null,
          isActive: input.isActive ?? current.isActive,
        }),
        createdAt: new Date(),
      })
      .run()

    return { id: variantId }
  })
}

export function setVariantActiveRepository(
  productId: number,
  variantId: number,
  isActive: boolean,
  actorId: number
) {
  return db.transaction((tx) => {
    const updated = tx
      .update(productVariants)
      .set({ isActive, updatedAt: new Date() })
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.productId, productId)
        )
      )
      .run()

    if (updated.changes !== 1) throw new Error("VARIANT_NOT_FOUND")

    if (!isActive) {
      onVariantDeactivatedTx(tx, {
        productId,
        variantId,
        actorId,
      })
    }

    tx.insert(adminLogs)
      .values({
        adminId: actorId,
        action: isActive
          ? "PRODUCT_VARIANT_ACTIVATED"
          : "PRODUCT_VARIANT_DEACTIVATED",
        entity: "product_variant",
        entityId: variantId,
        description: isActive
          ? `تنوع #${variantId} فعال شد.`
          : `تنوع #${variantId} غیرفعال شد.`,
        metadata: JSON.stringify({ productId, isActive }),
        createdAt: new Date(),
      })
      .run()

    return { id: variantId }
  })
}

export async function getVariantContextRepository(
  productId: number,
  variantId: number
) {
  const rows = await db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      sku: productVariants.sku,
      color: productVariants.color,
      size: productVariants.size,
      price: productVariants.price,
      stock: productVariants.stock,
      isActive: productVariants.isActive,
      imageUrl: productVariants.imageUrl,
      productName: products.name,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        eq(productVariants.id, variantId),
        eq(productVariants.productId, productId)
      )
    )
    .limit(1)

  return rows[0] ?? null
}
