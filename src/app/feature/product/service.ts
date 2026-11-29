import {
	createProductRepository,
	getFeaturedProductsRepository,
	getProductsRepository,
	getProductBySlugRepository,
	getProductByIdRepository,
	getPopularBrandsRepository,
	getProductsCountRepository,
	rollbackProductRepository,
} from "./repository"

import {
	createProductSchema,
} from "./schema"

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
	validateImageInput,
} from "../media/validation"

import type {
	Media,
} from "../media/types"

import type {
	Product,
	ProductCardData,
	ProductWithMedia,
	ProductQuery,
	ProductListResult,
	ProductDetailData,
	ProductDetailVariant,
	ProductDetailCategory,
} from "./types"
import { searchProductsPaginated } from "./search/engine"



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
	input:unknown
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


