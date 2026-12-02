import { and, eq, isNull, lt, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  cartItems,
  carts,
  guestCartItems,
  guestCarts,
  productVariants,
  products,
} from "@/db/schema"

const cartWithDetails = {
  items: {
    with: {
      product: {
        with: {
          productMedia: {
            with: {
              media: true,
            },
          },
        },
      },
      variant: true,
    },
  },
} as const

export async function getCartByUserIdRepository(userId: number) {
  return db.query.carts.findFirst({
    where: eq(carts.userId, userId),
    with: cartWithDetails,
  })
}

export async function ensureCartRepository(userId: number): Promise<number> {
  const existing = await db
    .select({ id: carts.id })
    .from(carts)
    .where(eq(carts.userId, userId))
    .limit(1)

  if (existing[0]) {
    return existing[0].id
  }

  const inserted = await db
    .insert(carts)
    .values({ userId })
    .onConflictDoNothing()
    .returning({ id: carts.id })

  if (inserted[0]) {
    return inserted[0].id
  }

  const retry = await db
    .select({ id: carts.id })
    .from(carts)
    .where(eq(carts.userId, userId))
    .limit(1)

  if (!retry[0]) {
    throw new Error("CART_CREATE_FAILED")
  }

  return retry[0].id
}

export async function getCartItemCountRepository(
  userId: number
): Promise<number> {
  const rows = await db
    .select({
      count: sql<number>`COALESCE(SUM(${cartItems.quantity}), 0)`,
    })
    .from(cartItems)
    .innerJoin(carts, eq(carts.id, cartItems.cartId))
    .where(eq(carts.userId, userId))

  return Number(rows[0]?.count ?? 0)
}

export async function getProductForCartRepository(productId: number) {
  return db.query.products.findFirst({
    where: eq(products.id, productId),
    with: {
      variants: true,
    },
  })
}

export async function getCartItemRepository(
  cartId: number,
  productId: number,
  variantId: number | null
) {
  return db.query.cartItems.findFirst({
    where: and(
      eq(cartItems.cartId, cartId),
      eq(cartItems.productId, productId),
      variantId === null
        ? isNull(cartItems.variantId)
        : eq(cartItems.variantId, variantId)
    ),
  })
}

export async function getCartItemWithDetailsRepository(
  userId: number,
  itemId: number
) {
  const cart = await db
    .select({ id: carts.id })
    .from(carts)
    .where(eq(carts.userId, userId))
    .limit(1)

  if (!cart[0]) {
    return undefined
  }

  return db.query.cartItems.findFirst({
    where: and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart[0].id)),
    with: {
      product: {
        with: {
          productMedia: {
            with: {
              media: true,
            },
          },
        },
      },
      variant: true,
    },
  })
}

export async function insertCartItemRepository(data: {
  cartId: number
  productId: number
  variantId: number | null
  quantity: number
}) {
  const rows = await db
    .insert(cartItems)
    .values(data)
    .returning({ id: cartItems.id })

  return rows[0] ?? null
}

export async function updateCartItemQuantityRepository(
  itemId: number,
  quantity: number
) {
  const rows = await db
    .update(cartItems)
    .set({ quantity })
    .where(eq(cartItems.id, itemId))
    .returning({ id: cartItems.id })

  return rows[0] ?? null
}

export async function removeCartItemRepository(itemId: number) {
  const rows = await db
    .delete(cartItems)
    .where(eq(cartItems.id, itemId))
    .returning({ id: cartItems.id })

  return rows[0] ?? null
}

export async function clearCartRepository(cartId: number) {
  await db.delete(cartItems).where(eq(cartItems.cartId, cartId))
}

/* ==========================================================================
   GUEST CART
   ========================================================================== */

const guestCartWithDetails = {
  items: {
    with: {
      product: {
        with: {
          productMedia: {
            with: {
              media: true,
            },
          },
        },
      },
      variant: true,
    },
  },
} as const

export async function purgeExpiredGuestCartsRepository() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  await db.delete(guestCarts).where(lt(guestCarts.createdAt, cutoff))
}

export async function ensureGuestCartRepository(token: string): Promise<number> {
  const inserted = await db
    .insert(guestCarts)
    .values({ token })
    .onConflictDoNothing()
    .returning({ id: guestCarts.id })

  if (inserted[0]) return inserted[0].id

  const existing = await db
    .select({ id: guestCarts.id })
    .from(guestCarts)
    .where(eq(guestCarts.token, token))
    .limit(1)

  if (!existing[0]) throw new Error("GUEST_CART_CREATE_FAILED")

  return existing[0].id
}

export async function getGuestCartByTokenRepository(token: string) {
  return db.query.guestCarts.findFirst({
    where: eq(guestCarts.token, token),
    with: guestCartWithDetails,
  })
}

export async function getGuestCartItemCountRepository(
  token: string | null | undefined
): Promise<number> {
  if (!token) return 0

  const rows = await db
    .select({
      count: sql<number>`COALESCE(SUM(${guestCartItems.quantity}), 0)`,
    })
    .from(guestCartItems)
    .innerJoin(guestCarts, eq(guestCarts.id, guestCartItems.guestCartId))
    .where(eq(guestCarts.token, token))

  return Number(rows[0]?.count ?? 0)
}

export async function getGuestCartItemRepository(
  cartId: number,
  productId: number,
  variantId: number | null
) {
  return db.query.guestCartItems.findFirst({
    where: and(
      eq(guestCartItems.guestCartId, cartId),
      eq(guestCartItems.productId, productId),
      variantId === null
        ? isNull(guestCartItems.variantId)
        : eq(guestCartItems.variantId, variantId)
    ),
  })
}

export async function getGuestCartItemWithDetailsRepository(
  token: string,
  itemId: number
) {
  const cart = await db
    .select({ id: guestCarts.id })
    .from(guestCarts)
    .where(eq(guestCarts.token, token))
    .limit(1)

  if (!cart[0]) return undefined

  return db.query.guestCartItems.findFirst({
    where: and(
      eq(guestCartItems.id, itemId),
      eq(guestCartItems.guestCartId, cart[0].id)
    ),
    with: {
      product: {
        with: {
          productMedia: {
            with: {
              media: true,
            },
          },
        },
      },
      variant: true,
    },
  })
}

export async function insertGuestCartItemRepository(data: {
  guestCartId: number
  productId: number
  variantId: number | null
  quantity: number
}) {
  const rows = await db
    .insert(guestCartItems)
    .values(data)
    .returning({ id: guestCartItems.id })

  return rows[0] ?? null
}

export async function updateGuestCartItemQuantityRepository(
  itemId: number,
  quantity: number
) {
  const rows = await db
    .update(guestCartItems)
    .set({ quantity })
    .where(eq(guestCartItems.id, itemId))
    .returning({ id: guestCartItems.id })

  return rows[0] ?? null
}

export async function removeGuestCartItemRepository(itemId: number) {
  const rows = await db
    .delete(guestCartItems)
    .where(eq(guestCartItems.id, itemId))
    .returning({ id: guestCartItems.id })

  return rows[0] ?? null
}

export async function clearGuestCartRepository(cartId: number) {
  await db.delete(guestCartItems).where(eq(guestCartItems.guestCartId, cartId))
}

export async function deleteGuestCartRepository(token: string) {
  await db.delete(guestCarts).where(eq(guestCarts.token, token))
}

/**
 * Moves every still-valid guest cart line into the customer's cart inside one
 * transaction. Duplicate product/variant pairs are merged instead of repeated
 * and quantities are capped to the current stock. All prices stay in the DB.
 */
export function mergeGuestCartRepository(userId: number, token: string) {
  return db.transaction((tx) => {
    const guestCart = tx
      .select({ id: guestCarts.id })
      .from(guestCarts)
      .where(eq(guestCarts.token, token))
      .get()

    if (!guestCart) return { merged: 0, skipped: 0 }

    const guestItems = tx
      .select({
        id: guestCartItems.id,
        productId: guestCartItems.productId,
        variantId: guestCartItems.variantId,
        quantity: guestCartItems.quantity,
        productStock: products.stock,
        productStatus: products.status,
        productDeletedAt: products.deletedAt,
        variantStock: productVariants.stock,
      })
      .from(guestCartItems)
      .innerJoin(products, eq(products.id, guestCartItems.productId))
      .leftJoin(
        productVariants,
        eq(productVariants.id, guestCartItems.variantId)
      )
      .where(eq(guestCartItems.guestCartId, guestCart.id))
      .all()

    if (guestItems.length === 0) {
      tx.delete(guestCarts).where(eq(guestCarts.id, guestCart.id)).run()
      return { merged: 0, skipped: 0 }
    }

    const existingCart = tx
      .select({ id: carts.id })
      .from(carts)
      .where(eq(carts.userId, userId))
      .get()

    let cartId = existingCart?.id

    if (!cartId) {
      cartId = tx
        .insert(carts)
        .values({ userId })
        .returning({ id: carts.id })
        .get().id
    }

    let merged = 0
    let skipped = 0

    for (const item of guestItems) {
      const stock =
        item.variantId === null ? item.productStock : (item.variantStock ?? 0)

      const unavailable =
        item.productStatus !== "active" ||
        item.productDeletedAt !== null ||
        stock <= 0

      if (unavailable) {
        skipped += 1
        continue
      }

      const existing = tx
        .select({
          id: cartItems.id,
          quantity: cartItems.quantity,
        })
        .from(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cartId),
            eq(cartItems.productId, item.productId),
            item.variantId === null
              ? isNull(cartItems.variantId)
              : eq(cartItems.variantId, item.variantId)
          )
        )
        .get()

      const nextQuantity = Math.min(
        (existing?.quantity ?? 0) + item.quantity,
        stock,
        99
      )

      if (existing) {
        tx.update(cartItems)
          .set({ quantity: nextQuantity })
          .where(eq(cartItems.id, existing.id))
          .run()
      } else {
        tx.insert(cartItems)
          .values({
            cartId,
            productId: item.productId,
            variantId: item.variantId,
            quantity: nextQuantity,
          })
          .run()
      }

      merged += 1
    }

    tx.delete(guestCarts).where(eq(guestCarts.id, guestCart.id)).run()

    return { merged, skipped }
  })
}
