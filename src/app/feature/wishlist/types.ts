export type WishlistMedia = {
  id: number
  url: string
  filename: string
  originalName: string
  sortOrder: number
  isPrimary: boolean
}

export type WishlistItem = {
  productId: number
  name: string
  slug: string
  brand: string | null
  price: number
  discount: number
  rating: number
  ratingCount: number
  shortDescription: string | null
  status: "draft" | "active" | "archived"
  isDeleted: boolean
  media: WishlistMedia[]
}

export type WishlistActionResult = {
  success: boolean
  wishlisted?: boolean
  requiresAuth?: boolean
  message?: string
}
