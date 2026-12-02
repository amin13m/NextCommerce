import {
	InferInsertModel,
	InferSelectModel
} from "drizzle-orm"

import {
	products,
	media,
	productMedia
} from "@/db/schema"



/* ================= PRODUCT ================= */

export type Product =
	InferSelectModel<typeof products>



export type NewProduct =
	InferInsertModel<typeof products>



/* ================= CREATE PRODUCT ================= */

export interface CreateProductInput {
	name: string
	slug: string
	sku: string
	description?: string
	shortDescription?: string
	brand?: string
	price: number
	discount: number
	stock: number
	status: "draft" | "active" | "archived"
	isFeatured: boolean
	seoTitle?: string
	seoDescription?: string
	categories?: number[]
	tags?: string[]
	images?: File[]
}



/* ================= CREATE PRODUCT ACTION STATE ================= */

export interface CreateProductFieldErrors {
	formErrors: string[]
	fieldErrors: Record<string, string[] | undefined>
}

export type ProductActionStatus =
	| "idle"
	| "success"
	| "error"
	| "info"



export interface CreateProductActionState {
	status: ProductActionStatus
	success: boolean
	message?: string
	errors?: CreateProductFieldErrors
}



/* ================= PRODUCT MEDIA ================= */

export type ProductMedia =
	InferSelectModel<typeof productMedia>



export type Media =
	InferSelectModel<typeof media>



export interface ProductImage {
	id: number
	url: string
	filename: string
	originalName: string
	sortOrder: number
	isPrimary: boolean
}



/* ================= PRODUCT CARD ================= */

export interface ProductCardData {
	id: number
	name: string
	slug: string
	brand: string | null
	price: number
	discount: number
	rating: number
	ratingCount: number
	isFeatured: boolean
	media: ProductImage[]
	shortDescription: string | null 
}



/* ================= PRODUCT WITH MEDIA ================= */

export interface ProductWithMedia extends Product {
	media: ProductImage[]
}

export interface ProductDetailVariant {
	id: number
	sku: string | null
	color: string | null
	size: string | null
	price: number | null
	stock: number | null
}

export interface ProductDetailCategory {
	id: number
	name: string
	slug: string
}

export interface ProductDetailData extends ProductWithMedia {
	variants: ProductDetailVariant[]
	categories: ProductDetailCategory[]
}



/* ================= PRICE ================= */

export function getFinalPrice(
	price: number,
	discount: number
): number {

	if (discount <= 0) {
		return price
	}

	return Math.max(
		0,
		Math.round(
			price - (price * discount) / 100
		)
	)
}



/* ================= FORMAT PRICE ================= */

export function formatPrice(
	price: number
): string {

	return new Intl.NumberFormat(
		"fa-IR"
	).format(price)
}


export interface BrandCardData {
	name: string
	slug: string
	productCount: number
}


/* ========================================================================== */
/* PRODUCT QUERY */
/* ========================================================================== */

export type ProductSortField =
	| "createdAt"
	| "updatedAt"
	| "publishedAt"
	| "price"
	| "rating"
	| "ratingCount"
	| "name"


export type ProductSortDirection =
	| "asc"
	| "desc"


export type ProductCategoryMode =
	| "or"
	| "and"


export interface ProductQuery {
	search?: string

	brands?: string[]

	categories?: string[]

	categoryMode?: ProductCategoryMode

	minPrice?: number
	maxPrice?: number

	minDiscount?: number
	maxDiscount?: number

	minRating?: number
	maxRating?: number

	minRatingCount?: number
	maxRatingCount?: number

	inStock?: boolean

	minStock?: number
	maxStock?: number

	featured?: boolean

	createdFrom?: Date
	createdTo?: Date

	publishedFrom?: Date
	publishedTo?: Date

	limit?: number
	offset?: number

	sortBy?: ProductSortField
	sortDirection?: ProductSortDirection
}


export interface ProductListResult {
	items: ProductCardData[]
	total: number
	limit: number
	offset: number
	hasMore: boolean
}




/* ==========================================================================
   ADMIN PRODUCT LIST
   ========================================================================== */

export type AdminProductStatus = "draft" | "active" | "archived"

export type AdminProductStockFilter = "all" | "in" | "low" | "out"

export type AdminProductSortField =
  | "createdAt"
  | "updatedAt"
  | "price"
  | "stock"
  | "name"

export interface AdminProductListQuery {
  search?: string
  status?: AdminProductStatus | "all"
  stock?: AdminProductStockFilter
  sortBy?: AdminProductSortField
  sortDirection?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export interface AdminProductListItem {
  id: number
  name: string
  slug: string
  sku: string
  brand: string | null
  price: number
  discount: number
  stock: number
  status: AdminProductStatus
  isFeatured: boolean
  createdAt: Date | null
  categoryName: string | null
  imageUrl: string | null
}

export interface AdminProductListResult {
  items: AdminProductListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface AdminProductMediaItem {
  id: number
  url: string
  filename: string
  originalName: string
  sortOrder: number
  isPrimary: boolean
}

export interface AdminProductDetail {
  id: number
  name: string
  slug: string
  sku: string
  brand: string | null
  description: string | null
  shortDescription: string | null
  price: number
  discount: number
  stock: number
  status: AdminProductStatus
  isFeatured: boolean
  seoTitle: string | null
  seoDescription: string | null
  createdAt: Date
  updatedAt: Date
  categoryIds: number[]
  tagNames: string[]
  media: AdminProductMediaItem[]
}

export interface UpdateProductInput {
  id: number
  name: string
  brand?: string
  description?: string
  shortDescription?: string
  price: number
  discount: number
  stock?: number
  status: AdminProductStatus
  isFeatured: boolean
  seoTitle?: string
  seoDescription?: string
  categories?: number[]
  tags?: string[]
  images?: File[]
  removeMediaIds?: number[]
}

export type ProductMutationResult =
  | { success: true; message: string }
  | { success: false; message: string; errors?: Record<string, string[]> }

// Partial<T> آپشنال کننده تمام پراپرتی های یک تایپ