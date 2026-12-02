export interface BrandListItem {
  name: string
  slug: string
  productCount: number
  activeCount: number
  totalStock: number
}

export interface BrandListResult {
  items: BrandListItem[]
  totalBrands: number
  brandedProducts: number
}

export type BrandMutationResult =
  | { success: true; message: string; affected: number }
  | { success: false; message: string }
