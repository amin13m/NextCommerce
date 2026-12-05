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

export interface AdminBrandListItem {
  id: number
  name: string
  slug: string
  description: string | null
  website: string | null
  logoMediaId: number | null
  logoUrl: string | null
  seoTitle: string | null
  seoDescription: string | null
  isActive: boolean
  createdAt: Date | null
  productCount: number
}

export interface AdminBrandListResult {
  items: AdminBrandListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface BrandAdminInput {
  id?: number
  name: string
  slug?: string
  description?: string | null
  website?: string | null
  logoMediaId?: number | null
  seoTitle?: string | null
  seoDescription?: string | null
  isActive?: boolean
}

export type BrandAdminMutationResult =
  | { success: true; message: string; brandId?: number }
  | { success: false; message: string }
