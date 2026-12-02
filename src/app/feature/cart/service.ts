import type { ProductImage } from "@/app/feature/product/types"

import {
  addToCartSchema,
  updateCartItemSchema,
} from "./schema"
import {
  clearCartRepository,
  clearGuestCartRepository,
  ensureCartRepository,
  ensureGuestCartRepository,
  getCartByUserIdRepository,
  getCartItemCountRepository,
  getCartItemRepository,
  getCartItemWithDetailsRepository,
  getGuestCartByTokenRepository,
  getGuestCartItemCountRepository,
  getGuestCartItemRepository,
  getGuestCartItemWithDetailsRepository,
  getProductForCartRepository,
  insertCartItemRepository,
  insertGuestCartItemRepository,
  mergeGuestCartRepository,
  purgeExpiredGuestCartsRepository,
  removeCartItemRepository,
  removeGuestCartItemRepository,
  updateCartItemQuantityRepository,
  updateGuestCartItemQuantityRepository,
} from "./repository"
import type { CartActionResult, CartData, CartItemData } from "./types"

const MAX_QUANTITY = 99

function getMedia(productMedia: Array<{
  sortOrder: number
  isPrimary: boolean
  media: {
    id: number
    url: string
    filename: string
    originalName: string
  }
}>): ProductImage[] {
  const media = productMedia.map((item) => ({
    id: item.media.id,
    url: item.media.url,
    filename: item.media.filename,
    originalName: item.media.originalName,
    sortOrder: item.sortOrder,
    isPrimary: item.isPrimary,
  }))

  media.sort((a, b) => a.sortOrder - b.sortOrder)

  return media
}

function getStock(
  productStock: number,
  variantStock: number | null | undefined
) {
  return variantStock == null ? productStock : variantStock
}

function calculateUnitPrice(price: number, discount: number) {
  return Math.max(0, price - Math.floor((price * discount) / 100))
}

type RawCart = Awaited<ReturnType<typeof getCartByUserIdRepository>>
type RawCartItem = NonNullable<RawCart>["items"][number]

type CartLike = {
  id: number
  items: Array<{
    id: number
    productId: number
    variantId: number | null
    quantity: number
    product: RawCartItem["product"]
    variant: RawCartItem["variant"]
  }>
}

function mapCart(cart: CartLike): CartData {
  const items: CartItemData[] = cart.items.map((item) => {
    const product = item.product
    const variant = item.variant
    const basePrice = variant?.price ?? product.price
    const stock = getStock(product.stock, variant?.stock)
    const isAvailable =
      product.status === "active" &&
      !product.deletedAt &&
      stock > 0 &&
      item.quantity <= stock &&
      stock >= 1

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId ?? null,
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      basePrice,
      discount: product.discount,
      unitPrice: calculateUnitPrice(basePrice, product.discount),
      quantity: item.quantity,
      stock,
      status: product.status,
      isAvailable,
      variantLabel:
        [variant?.color, variant?.size].filter(Boolean).join(" / ") || null,
      media: getMedia(product.productMedia ?? []),
    }
  })

  const availableItems = items.filter((item) => item.isAvailable)

  const subtotal = availableItems.reduce(
    (sum, item) => sum + item.basePrice * item.quantity,
    0
  )

  const total = availableItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  )

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal,
    discountTotal: subtotal - total,
    total,
    unavailableCount: items.length - availableItems.length,
  }
}

export async function getCart(userId: number): Promise<CartData | null> {
  const cart = await getCartByUserIdRepository(userId)

  if (!cart) return null

  return mapCart(cart)
}

export async function getCartItemCount(userId: number): Promise<number> {
  return getCartItemCountRepository(userId)
}

export async function addToCart(
  userId: number,
  input: unknown
): Promise<CartActionResult> {
  const parsed = addToCartSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "اطلاعات محصول معتبر نیست." }
  }

  const { productId, variantId, quantity } = parsed.data

  const product = await getProductForCartRepository(productId)

  if (!product || product.deletedAt || product.status !== "active") {
    return { success: false, message: "این محصول در حال حاضر قابل خرید نیست." }
  }

  const variant =
    variantId === null
      ? null
      : product.variants.find((item) => item.id === variantId) ?? null

  if (variantId !== null && !variant) {
    return { success: false, message: "تنوع انتخاب‌شده برای این محصول پیدا نشد." }
  }

  const stock = getStock(product.stock, variant?.stock)

  if (stock <= 0) {
    return { success: false, message: "این محصول موجود نیست." }
  }

  const cartId = await ensureCartRepository(userId)
  const existing = await getCartItemRepository(cartId, productId, variantId)
  const currentQuantity = existing?.quantity ?? 0
  const nextQuantity = Math.min(currentQuantity + quantity, stock, MAX_QUANTITY)

  if (existing && nextQuantity === currentQuantity) {
    return {
      success: false,
      message: `حداکثر موجودی این محصول ${stock.toLocaleString("fa-IR")} عدد است.`,
      count: await getCartItemCountRepository(userId),
    }
  }

  if (existing) {
    await updateCartItemQuantityRepository(existing.id, nextQuantity)
  } else {
    await insertCartItemRepository({
      cartId,
      productId,
      variantId,
      quantity: nextQuantity,
    })
  }

  return {
    success: true,
    message: "محصول به سبد خرید اضافه شد.",
    count: await getCartItemCountRepository(userId),
  }
}

export async function updateCartItemQuantity(
  userId: number,
  input: unknown
): Promise<CartActionResult> {
  const parsed = updateCartItemSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "تعداد انتخاب‌شده معتبر نیست." }
  }

  const item = await getCartItemWithDetailsRepository(
    userId,
    parsed.data.itemId
  )

  if (!item) {
    return { success: false, message: "این آیتم در سبد خرید شما پیدا نشد." }
  }

  const stock = getStock(item.product.stock, item.variant?.stock)

  if (item.product.status !== "active" || item.product.deletedAt) {
    return { success: false, message: "این محصول دیگر قابل خرید نیست." }
  }

  if (stock <= 0) {
    return { success: false, message: "این محصول موجود نیست." }
  }

  const quantity = Math.min(
    Math.max(parsed.data.quantity, 1),
    stock,
    MAX_QUANTITY
  )

  await updateCartItemQuantityRepository(item.id, quantity)

  return {
    success: true,
    message:
      quantity !== parsed.data.quantity
        ? `تعداد به حداکثر موجودی (${stock.toLocaleString("fa-IR")} عدد) محدود شد.`
        : undefined,
    count: await getCartItemCountRepository(userId),
  }
}

export async function removeCartItem(
  userId: number,
  itemId: number
): Promise<CartActionResult> {
  const item = await getCartItemWithDetailsRepository(userId, itemId)

  if (!item) {
    return { success: false, message: "این آیتم در سبد خرید شما پیدا نشد." }
  }

  await removeCartItemRepository(item.id)

  return {
    success: true,
    message: "محصول از سبد خرید حذف شد.",
    count: await getCartItemCountRepository(userId),
  }
}

export async function clearCart(userId: number): Promise<CartActionResult> {
  const cart = await getCartByUserIdRepository(userId)

  if (!cart) {
    return { success: true, count: 0 }
  }

  await clearCartRepository(cart.id)

  return { success: true, message: "سبد خرید خالی شد.", count: 0 }
}

/* ==========================================================================
   GUEST CART
   ========================================================================== */

export async function getGuestCart(
  token: string | null | undefined
): Promise<CartData | null> {
  if (!token) return null

  const cart = await getGuestCartByTokenRepository(token)

  if (!cart) return null

  return mapCart(cart)
}

export async function getGuestCartItemCount(
  token: string | null | undefined
): Promise<number> {
  return getGuestCartItemCountRepository(token)
}

export async function addToGuestCart(
  token: string,
  input: unknown
): Promise<CartActionResult> {
  const parsed = addToCartSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "اطلاعات محصول معتبر نیست." }
  }

  const { productId, variantId, quantity } = parsed.data

  const product = await getProductForCartRepository(productId)

  if (!product || product.deletedAt || product.status !== "active") {
    return { success: false, message: "این محصول در حال حاضر قابل خرید نیست." }
  }

  const variant =
    variantId === null
      ? null
      : product.variants.find((item) => item.id === variantId) ?? null

  if (variantId !== null && !variant) {
    return { success: false, message: "تنوع انتخاب‌شده برای این محصول پیدا نشد." }
  }

  const stock = getStock(product.stock, variant?.stock)

  if (stock <= 0) {
    return { success: false, message: "این محصول موجود نیست." }
  }

  await purgeExpiredGuestCartsRepository().catch(() => undefined)

  const cartId = await ensureGuestCartRepository(token)
  const existing = await getGuestCartItemRepository(
    cartId,
    productId,
    variantId
  )
  const currentQuantity = existing?.quantity ?? 0
  const nextQuantity = Math.min(currentQuantity + quantity, stock, MAX_QUANTITY)

  if (existing && nextQuantity === currentQuantity) {
    return {
      success: false,
      message: `حداکثر موجودی این محصول ${stock.toLocaleString("fa-IR")} عدد است.`,
      count: await getGuestCartItemCountRepository(token),
    }
  }

  if (existing) {
    await updateGuestCartItemQuantityRepository(existing.id, nextQuantity)
  } else {
    await insertGuestCartItemRepository({
      guestCartId: cartId,
      productId,
      variantId,
      quantity: nextQuantity,
    })
  }

  return {
    success: true,
    message: "محصول به سبد خرید اضافه شد.",
    count: await getGuestCartItemCountRepository(token),
  }
}

export async function updateGuestCartItemQuantity(
  token: string,
  input: unknown
): Promise<CartActionResult> {
  const parsed = updateCartItemSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "تعداد انتخاب‌شده معتبر نیست." }
  }

  const item = await getGuestCartItemWithDetailsRepository(
    token,
    parsed.data.itemId
  )

  if (!item) {
    return { success: false, message: "این آیتم در سبد خرید شما پیدا نشد." }
  }

  const stock = getStock(item.product.stock, item.variant?.stock)

  if (item.product.status !== "active" || item.product.deletedAt) {
    return { success: false, message: "این محصول دیگر قابل خرید نیست." }
  }

  if (stock <= 0) {
    return { success: false, message: "این محصول موجود نیست." }
  }

  const quantity = Math.min(
    Math.max(parsed.data.quantity, 1),
    stock,
    MAX_QUANTITY
  )

  await updateGuestCartItemQuantityRepository(item.id, quantity)

  return {
    success: true,
    message:
      quantity !== parsed.data.quantity
        ? `تعداد به حداکثر موجودی (${stock.toLocaleString("fa-IR")} عدد) محدود شد.`
        : undefined,
    count: await getGuestCartItemCountRepository(token),
  }
}

export async function removeGuestCartItem(
  token: string,
  itemId: number
): Promise<CartActionResult> {
  const item = await getGuestCartItemWithDetailsRepository(token, itemId)

  if (!item) {
    return { success: false, message: "این آیتم در سبد خرید شما پیدا نشد." }
  }

  await removeGuestCartItemRepository(item.id)

  return {
    success: true,
    message: "محصول از سبد خرید حذف شد.",
    count: await getGuestCartItemCountRepository(token),
  }
}

export async function clearGuestCart(
  token: string
): Promise<CartActionResult> {
  const cart = await getGuestCartByTokenRepository(token)

  if (!cart) {
    return { success: true, count: 0 }
  }

  await clearGuestCartRepository(cart.id)

  return { success: true, message: "سبد خرید خالی شد.", count: 0 }
}

/**
 * Merges the anonymous cart after login/registration. The guest cart is
 * removed in the same transaction, so a repeated call cannot duplicate items.
 */
export async function mergeGuestCartIntoUser(
  userId: number,
  token: string | null | undefined
) {
  if (!token) return { merged: 0, skipped: 0 }

  return mergeGuestCartRepository(userId, token)
}
