import type {
	InferInsertModel,
	InferSelectModel,
} from "drizzle-orm"

import { categories } from "@/db/schema"



/* ==========================================================================
   DATABASE TYPES
   ========================================================================== */

export type Category =
	InferSelectModel<typeof categories>

export type NewCategory =
	InferInsertModel<typeof categories>



/* ==========================================================================
   INPUT TYPES
   ========================================================================== */

export interface CreateCategoryInput {
	name: string
	slug?: string
	image?: string
	parentId?: number
	description?: string
	sortOrder?: number
	isActive?: boolean
	seoTitle?: string
	seoDescription?: string
}

export interface UpdateCategoryInput {
	name?: string
	slug?: string
	image?: string
	parentId?: number
	description?: string
	sortOrder?: number
	isActive?: boolean
	seoTitle?: string
	seoDescription?: string
}



/* ==========================================================================
   CATEGORY CARD
   ========================================================================== */

export interface CategoryCardData {
	id: number
	name: string
	slug: string
	image: string | null
	productCount: number
}



/* ==========================================================================
   ACTION STATE
   ========================================================================== */

export interface CategoryActionState {
	success: boolean
	message?: string
	errors?: Record<string, string[]>
	category?: CategoryCardData
	categories?: CategoryCardData[]
}


export type CategoryErrors = Record<string, string[]>


export interface CategoryActionState {
	success: boolean
	message?: string
	errors?: CategoryErrors
	category?: CategoryCardData
	categories?: CategoryCardData[]
}



/* ==========================================================================
   ADMIN
   ========================================================================== */

export interface AdminCategoryItem {
	id: number
	name: string
	slug: string
	image: string | null
	parentId: number | null
	parentName: string | null
	description: string | null
	sortOrder: number
	isActive: boolean
	seoTitle: string | null
	seoDescription: string | null
	productCount: number
}