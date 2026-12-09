import {
	createProductRepository,
	deleteProductRepository,
	getAdminProductDetailRepository,
	getAdminProductsRepository,
	getFeaturedProductsRepository,
	getProductMediaRelationRepository,
	getProductsRepository,
	getProductBySlugRepository,
	getProductByIdRepository,
	getPopularBrandsRepository,
	getProductsCountRepository,
	rollbackProductRepository,
	updateAdminProductRepository,
	updateProductStatusRepository,
} from "./repository"

import {
	createProductSchema,
	productStatusSchema,
	updateProductSchema,
} from "./schema"

import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
	generateSKU,
} from "./sku"

import {
	generateUniqueSlug,
} from "./slug"

import {
	deleteUploadedMedia,
	uploadProductImage,
} from "../media/service"

import {
	setPrimaryProductMedia,
} from "../media/repository"

import {
	validateImageInput,
} from "../media/validation"

import type {
	Media,
} from "../media/types"

import type {
	AdminProductDetail,
	AdminProductListQuery,
	AdminProductListResult,
	AdminProductStatus,
	Product,
	ProductCardData,
	ProductMutationResult,
	ProductWithMedia,
	ProductQuery,
	ProductListResult,
	ProductDetailData,
	ProductDetailVariant,
	ProductDetailCategory,
} from "./types"
import { searchProductsPaginated } from "./search/engine"

import {
  markAffectedProductsDirty,
  markProductAndAffectedDirty,
  markProductDirty,
} from "@/app/feature/recommendation/service"



/* ================= MAP PRODUCT ================= */

type ProductMediaRecord = {
	sortOrder: number
	isPrimary: boolean
	media: {
		id: number
		url: string
		filename: string
		originalName: string
	}
}

type ProductRecord = {
	id: number
	name: string
	slug: string
	sku: string
	brand: string | null
	brandId: number | null
	description: string | null
	shortDescription: string | null
	price: number
	discount: number
	stock: number
	rating: number
	ratingCount: number
	status: "draft" | "active" | "archived"
	isFeatured: boolean
	seoTitle: string | null
	seoDescription: string | null
	createdAt: Date
	updatedAt: Date
	publishedAt: Date | null
	deletedAt: Date | null
	productMedia?: ProductMediaRecord[]
}

function mapProductMedia(
	product: ProductRecord
):ProductWithMedia{

	return{

		...product,

		media:(product.productMedia ?? []).map(
			(item)=>({

				id:item.media.id,

				url:item.media.url,

				filename:item.media.filename,

				originalName:item.media.originalName,

				sortOrder:item.sortOrder,

				isPrimary:item.isPrimary

			})
		)

	}
}



/* ================= MAP CARD ================= */

function mapProductCard(
	product: ProductRecord
):ProductCardData{

	const mapped=mapProductMedia(product)

	return{

		id:mapped.id,

		name:mapped.name,

		slug:mapped.slug,

		brand:mapped.brand,

		price:mapped.price,

		discount:mapped.discount,

		rating:mapped.rating,

		ratingCount:mapped.ratingCount,

		isFeatured:mapped.isFeatured,

		media:mapped.media ,
        
		shortDescription: mapped.shortDescription ,

	}
}



/* ================= FEATURED PRODUCTS ================= */

export async function getFeaturedProducts(
	limit = 8
): Promise<ProductCardData[]> {
	const products =
		await getFeaturedProductsRepository(limit)

	return products.map(mapProductCard)
}



/* ================= PRODUCTS ================= */













export async function getProducts(
	query: ProductQuery = {}
): Promise<ProductListResult> {
	const limit = Math.min(
		Math.max(query.limit ?? 20, 1),
		100
	)

	const offset = Math.max(
		query.offset ?? 0,
		0
	)

	const hasSearch =
		typeof query.search === "string" &&
		query.search.trim().length > 0

	/*
	|--------------------------------------------------------------------------
	| Search Mode
	|--------------------------------------------------------------------------
	|
	| Filters
	|   ↓
	| DB
	|   ↓
	| ALL filtered products
	|   ↓
	| Search Engine
	|   ↓
	| Relevance
	|   ↓
	| Pagination
	|
	*/

	if (hasSearch) {
		const products =
			await getProductsRepository({
				...query,

				/*
				 * Repository must not paginate
				 * when relevance search is active.
				 */
				limit: undefined,
				offset: undefined,
			})

		const mappedProducts: ProductCardData[] =
			products.map(mapProductCard)

		return searchProductsPaginated(
			mappedProducts,
			{
				query: query.search,
				limit,
				offset,
			}
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Normal Filter Mode
	|--------------------------------------------------------------------------
	|
	| Filters
	|   ↓
	| DB
	|   ↓
	| Pagination
	|
	*/

	const [products, total] =
		await Promise.all([
			getProductsRepository({
				...query,
				limit,
				offset,
			}),

			getProductsCountRepository(query),
		])

	const items: ProductCardData[] =
		products.map(mapProductCard)

	return {
		items,
		total,
		limit,
		offset,
		hasMore:
			offset + items.length < total,
	}
}





/* ================= PRODUCTS COUNT ================= */

export async function getProductsCount() {
	return getProductsCountRepository()
}



/* ================= PRODUCT DETAIL ================= */

type ProductDetailRecord = ProductRecord & {
	variants?: Array<{
		id: number
		sku: string | null
		color: string | null
		size: string | null
		price: number | null
		stock: number | null
	}>
	productCategories?: Array<{
		category: {
			id: number
			name: string
			slug: string
		} | null
	}>
}

function mapProductDetail(
	product: ProductDetailRecord
):ProductDetailData{

	const mapped = mapProductMedia(product)

	const variants: ProductDetailVariant[] =
		(product.variants ?? []).map((variant) => ({
			id: variant.id,
			sku: variant.sku ?? null,
			color: variant.color ?? null,
			size: variant.size ?? null,
			price: variant.price ?? null,
			stock: variant.stock ?? null,
		}))

	const categories: ProductDetailCategory[] =
		(product.productCategories ?? [])
			.map((item) => item.category)
			.filter((category): category is ProductDetailCategory => Boolean(category))
			.map((category) => ({
				id: category.id,
				name: category.name,
				slug: category.slug,
			}))

	return {
		...mapped,
		variants,
		categories,
	}
}

export async function getProductBySlug(
	slug:string
): Promise<ProductDetailData | null>{

	const product=
		await getProductBySlugRepository(slug)

	if(!product){
		return null
	}

	return mapProductDetail(product)
}



export async function getProductById(
	id:number
){

	const product=
		await getProductByIdRepository(id)

	if(!product){
		return null
	}

	return mapProductMedia(product)
}



/* ================= CREATE ================= */

export type CreateProductResult =
	| {
			success: true
			product: Product
	  }
	| {
			success: false
			message?: string
			errors?: {
				formErrors: string[]
				fieldErrors: Record<string, string[] | undefined>
			}
	  }

export async function createProductService(
	input:unknown,
	adminId?: number
): Promise<CreateProductResult>{

	const result=
		createProductSchema.safeParse(input)

	if(!result.success){

		return{

			success:false,

			errors:result.error.flatten()

		}

	}


	const data=result.data

	const images=
		data.images && data.images.length > 0
			? data.images
			: data.image
				? [data.image]
				: []

	/*
	|--------------------------------------------------------------------------
	| Validate every image before touching the database so an invalid upload
	| cannot leave a product behind.
	|--------------------------------------------------------------------------
	*/

	try{

		for(const file of images){

			validateImageInput({
				file,
				mediaType:"product_image"
			})

		}

	}catch(error){

		return{

			success:false,

			message:
				error instanceof Error
					? error.message
					: "تصویر ارسال‌شده معتبر نیست."

		}

	}


	let createdProduct:Product | null=null
	const uploadedMedia:Media[]=[]

	try{

		const slug=
			await generateUniqueSlug(data.name)

		const sku=
			generateSKU()


		const product=
			await createProductRepository(

				{

					name:data.name,

					slug,

					sku,

					brand:data.brand,

					description:data.description,

					shortDescription:data.shortDescription,

					price:data.price,

					discount:data.discount,

					stock:data.stock,

					status:data.status,

					isFeatured:data.isFeatured,

					seoTitle:data.seoTitle,

					seoDescription:data.seoDescription

				},

				data.categories ?? [],

				data.tags ?? []

			)

		if(!product || !product.id){

			throw new Error(
				"Product insert did not return a row"
			)

		}

		createdProduct=product


		for(let index=0;index<images.length;index++){

			const media=
				await uploadProductImage({

					file:images[index],

					productId:product.id,

					isPrimary:index===0,

					sortOrder:index

				})

			if(!media || !media.id){

				throw new Error(
					"Media upload did not return a row"
				)

			}

			uploadedMedia.push(media)

		}


		await markProductAndAffectedDirty(
			product.id,
			"product_created"
		).catch((error) => {
			console.error("[recommendation] mark dirty failed", error)
		})

		if(adminId){
			db.insert(adminLogs)
				.values({
					adminId,
					action: "PRODUCT_CREATED",
					entity: "product",
					entityId: product.id,
					description: `محصول «${product.name}» ایجاد شد.`,
					metadata: JSON.stringify({
						after: {
							name: product.name,
							sku: product.sku,
							price: product.price,
							stock: product.stock,
							status: product.status,
						},
					}),
				})
				.run()
		}

		return{

			success:true,

			product

		}

	}catch(error){

		/*
		|--------------------------------------------------------------------------
		| Roll back everything created by this attempt so a failed upload never
		| leaves an orphaned product, media row, or stored file behind.
		|--------------------------------------------------------------------------
		*/

		if(createdProduct){

			for(const media of uploadedMedia){

				await deleteUploadedMedia(
					createdProduct.id,
					media
				)

			}

			await rollbackProductRepository(createdProduct.id)
				.catch((rollbackError)=>{

					console.error(
						"[createProductService] rollback failed",
						rollbackError
					)

				})

		}

		console.error(
			"[createProductService]",
			error
		)

		return{

			success:false,

			message:
				"خطایی هنگام ایجاد محصول رخ داد."

		}

	}

}



/* ================= POPULAR BRANDS ================= */

export async function getPopularBrands(
	limit = 8
) {
	const brands =
		await getPopularBrandsRepository(limit)

	return brands.map((brand) => ({
		name: brand.name ?? "",
		slug: (brand.name ?? "")
			.toLowerCase()
			.replace(/\s+/g, "-")
			.replace(/[^\u0600-\u06FF\w-]/g, "")
			.replace(/-+/g, "-")
			.replace(/^-|-$/g, ""),
		productCount: Number(brand.productCount),
	}))
}



/* ==========================================================================
   ADMIN — LIST
   ========================================================================== */

export async function getAdminProducts(
	query: AdminProductListQuery = {}
): Promise<AdminProductListResult> {
	const { rows, total, page, pageSize } =
		await getAdminProductsRepository(query)

	return {
		items: rows.map((row) => ({
			...row,
			status: row.status as AdminProductStatus,
			createdAt: row.createdAt ?? null,
			categoryName: row.categoryName ?? null,
			imageUrl: row.imageUrl ?? null,
		})),
		total,
		page,
		pageSize,
		pageCount: Math.max(Math.ceil(total / pageSize), 1),
	}
}



/* ==========================================================================
   ADMIN — DETAIL
   ========================================================================== */

export async function getAdminProductDetail(
	id: number
): Promise<AdminProductDetail | null> {
	if (!Number.isInteger(id) || id <= 0) {
		return null
	}

	const product = await getAdminProductDetailRepository(id)

	if (!product) {
		return null
	}

	return {
		id: product.id,
		name: product.name,
		slug: product.slug,
		sku: product.sku,
		brand: product.brand,
		description: product.description,
		shortDescription: product.shortDescription,
		price: product.price,
		discount: product.discount,
		stock: product.stock,
		status: product.status as AdminProductStatus,
		isFeatured: product.isFeatured,
		seoTitle: product.seoTitle,
		seoDescription: product.seoDescription,
		createdAt: product.createdAt,
		updatedAt: product.updatedAt,
		categoryIds: product.productCategories
			.map((item) => item.category?.id)
			.filter((value): value is number => typeof value === "number"),
		tagNames: product.productTags
			.map((item) => item.tag?.name)
			.filter((value): value is string => typeof value === "string"),
		media: product.productMedia.map((item) => ({
			id: item.media.id,
			url: item.media.url,
			filename: item.media.filename,
			originalName: item.media.originalName,
			sortOrder: item.sortOrder,
			isPrimary: item.isPrimary,
		})),
	}
}



/* ==========================================================================
   ADMIN — UPDATE
   ========================================================================== */

export async function updateProductService(
	input: unknown,
	adminId?: number
): Promise<ProductMutationResult> {
	const result = updateProductSchema.safeParse(input)

	if (!result.success) {
		return {
			success: false,
			message: "اطلاعات واردشده معتبر نیست.",
			errors: result.error.flatten().fieldErrors as Record<
				string,
				string[]
			>,
		}
	}

	const data = result.data

	const existing = await getAdminProductDetailRepository(data.id)

	if (!existing) {
		return {
			success: false,
			message: "محصول موردنظر پیدا نشد.",
		}
	}

	const images = data.images ?? []
	const removeMediaIds = data.removeMediaIds ?? []

	/* Validate every upload before mutating the database. */
	try {
		for (const file of images) {
			validateImageInput({
				file,
				mediaType: "product_image",
			})
		}
	} catch (error) {
		return {
			success: false,
			message:
				error instanceof Error
					? error.message
					: "تصویر ارسال‌شده معتبر نیست.",
		}
	}

	const uploaded: Media[] = []

	try {
		const slug =
			data.name !== existing.name
				? await generateUniqueSlug(data.name, data.id)
				: existing.slug

		const shouldMarkRecommendationDirty =
			data.brand !== existing.brand ||
			data.status !== existing.status ||
			JSON.stringify([...(data.categories ?? [])].sort()) !==
				JSON.stringify(
					[...(existing.productCategories ?? [])]
						.map((item) => item.category?.id)
						.filter((value): value is number => typeof value === "number")
						.sort()
				) ||
			JSON.stringify([...(data.tags ?? [])].sort()) !==
				JSON.stringify(
					[...(existing.productTags ?? [])]
						.map((item) => item.tag?.name)
						.filter((value): value is string => typeof value === "string")
						.sort()
				)

		if (shouldMarkRecommendationDirty) {
			await markAffectedProductsDirty(
				data.id,
				"product_updated"
			).catch((error) => {
				console.error("[recommendation] mark dirty failed", error)
			})
		}

		await updateAdminProductRepository(
			data.id,
			{
				name: data.name,
				slug,
				brand: data.brand,
				description: data.description,
				shortDescription: data.shortDescription,
				price: data.price,
				discount: data.discount,
				stock: data.stock,
				status: data.status,
				isFeatured: data.isFeatured,
				seoTitle: data.seoTitle,
				seoDescription: data.seoDescription,
			},
			data.categories ?? [],
			data.tags ?? [],
			adminId
		)

		if (shouldMarkRecommendationDirty) {
			await markProductAndAffectedDirty(
				data.id,
				"product_updated"
			).catch((error) => {
				console.error("[recommendation] mark dirty failed", error)
			})
		}

		for (const mediaId of removeMediaIds) {
			const relation = await getProductMediaRelationRepository(
				data.id,
				mediaId
			)

			if (relation?.media) {
				await deleteUploadedMedia(data.id, relation.media)
			}
		}

		const remainingMedia = existing.productMedia.filter(
			(item) => !removeMediaIds.includes(item.media.id)
		)

		if (
			remainingMedia.length > 0 &&
			!remainingMedia.some((item) => item.isPrimary)
		) {
			await setPrimaryProductMedia(
				data.id,
				remainingMedia[0].media.id
			)
		}

		const nextSortOrder =
			remainingMedia.reduce(
				(max, item) => Math.max(max, item.sortOrder),
				-1
			) + 1

		for (let index = 0; index < images.length; index++) {
			const media = await uploadProductImage({
				file: images[index],
				productId: data.id,
				isPrimary: remainingMedia.length === 0 && index === 0,
				sortOrder: nextSortOrder + index,
			})

			uploaded.push(media)
		}

		if (adminId) {
			db.insert(adminLogs)
				.values({
					adminId,
					action: "PRODUCT_UPDATED",
					entity: "product",
					entityId: data.id,
					description: `محصول «${data.name}» ویرایش شد.`,
					metadata: JSON.stringify({
						before: {
							name: existing.name,
							price: existing.price,
							stock: existing.stock,
							status: existing.status,
						},
						after: {
							name: data.name,
							price: data.price,
							stock: data.stock,
							status: data.status,
						},
					}),
				})
				.run()
		}

		return {
			success: true,
			message: "محصول با موفقیت بروزرسانی شد.",
		}
	} catch (error) {
		for (const media of uploaded) {
			await deleteUploadedMedia(data.id, media)
		}

		console.error("[updateProductService]", error)

		return {
			success: false,
			message: "خطایی هنگام بروزرسانی محصول رخ داد.",
		}
	}
}



/* ==========================================================================
   ADMIN — STATUS
   ========================================================================== */

export async function updateProductStatusService(
	input: unknown,
	adminId: number
): Promise<ProductMutationResult> {
	const parsed = productStatusSchema.safeParse(input)

	if (!parsed.success) {
		return {
			success: false,
			message: "اطلاعات ارسال‌شده معتبر نیست.",
		}
	}

	const { id, status } = parsed.data

	await markAffectedProductsDirty(id, "status_changed").catch((error) => {
		console.error("[recommendation] mark dirty failed", error)
	})

	const product = await updateProductStatusRepository(id, status)

	if (!product) {
		return {
			success: false,
			message: "محصول موردنظر پیدا نشد.",
		}
	}

	db.insert(adminLogs)
		.values({
			adminId,
			action: "PRODUCT_STATUS_CHANGED",
			entity: "product",
			entityId: id,
			description: `وضعیت محصول «${product.name}» به ${status} تغییر کرد.`,
		})
		.run()

		await markProductDirty(id, "status_changed").catch((error) => {
		console.error("[recommendation] mark dirty failed", error)
	})

		return {
			success: true,
			message:
				status === "active"
				? "محصول فعال شد."
				: status === "archived"
					? "محصول آرشیو شد."
					: "محصول به پیش‌نویس منتقل شد.",
	}
}



/* ==========================================================================
   ADMIN — DELETE
   ========================================================================== */

export async function deleteProductService(
	id: number,
	adminId: number
): Promise<ProductMutationResult> {
	if (!Number.isInteger(id) || id <= 0) {
		return {
			success: false,
			message: "شناسه محصول معتبر نیست.",
		}
	}

	await markAffectedProductsDirty(id, "product_deleted").catch((error) => {
		console.error("[recommendation] mark dirty failed", error)
	})

	const product = await deleteProductRepository(id)

	if (!product) {
		return {
			success: false,
			message: "محصول موردنظر پیدا نشد.",
		}
	}

	db.insert(adminLogs)
		.values({
			adminId,
			action: "PRODUCT_DELETED",
			entity: "product",
			entityId: id,
			description: `محصول «${product.name}» حذف شد.`,
		})
		.run()

	return {
		success: true,
		message: "محصول با موفقیت حذف شد.",
	}
}


