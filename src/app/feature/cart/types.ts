import type { ProductImage } from "@/app/feature/product/types"

export type CartItemData = {
  id: number
  productId: number
  variantId: number | null
  name: string
  slug: string
  brand: string | null
  basePrice: number
  discount: number
  unitPrice: number
  quantity: number
  stock: number
  status: "draft" | "active" | "archived"
  isAvailable: boolean
  variantLabel: string | null
  media: ProductImage[]
}

export type CartData = {
  id: number
  items: CartItemData[]
  itemCount: number
  subtotal: number
  discountTotal: number
  total: number
  unavailableCount: number
}

export type CartActionResult = {
  success: boolean
  message?: string
  count?: number
  requiresAuth?: boolean
}
