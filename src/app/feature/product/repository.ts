import { db } from "@/db"
import {
	adminLogs,
	categories,
	inventoryLogs,
	products,
	productMedia,
	productVariants,
	productCategories,
	productTags,
	tags,
} from "@/db/schema"
import { normalizeTagNames } from "../tag/normalize"
import {
	linkTagsToProduct,
	resolveOrCreateTagIds,
} from "../tag/repository"
import { onProductArchivedTx } from "../tasks/events"
import {
	and,
	asc,
	desc,
	eq,
	gte,
	inArray,
	isNull,
	like,
	lte,
	or,
	sql,
	SQL,
} from "drizzle-orm"
import type {
	AdminProductListQuery,
	NewProduct,
	ProductQuery,
} from "./types"



/* ================= CREATE ================= */

export async function createProductRepository(
	data: NewProduct,
	categoryIds: number[] = [],
	tagNames: string[] = []
) {
	return db.transaction((tx) => {
		const product = tx
			.insert(products)
			.values(data)
			.returning()
			.get()

		if (!product || !product.id) {
			throw new Error(
				"Product insert did not return a row"
			)
		}

		if (categoryIds.length > 0) {
			const validCategories = tx
				.select({
					id: categories.id,
				})
				.from(categories)
				.where(
					and(
						inArray(categories.id, categoryIds),
						eq(categories.isActive, true),
						isNull(categories.deletedAt)
					)
				)
				.all()

			if (validCategories.length > 0) {
				tx.insert(productCategories)
					.values(
						validCategories.map((category) => ({
							productId: product.id,
							categoryId: category.id,
						}))
					)
					.run()
			}
		}

		if (tagNames.length > 0) {
			const expectedTagCount =
				normalizeTagNames(tagNames).length

			const tagIds = resolveOrCreateTagIds(
				tx,
				tagNames
			)

			if (tagIds.length !== expectedTagCount) {
				throw new Error(
					"Tag resolution did not return an id for every tag"
				)
			}

			linkTagsToProduct(
				tx,
				product.id,
				tagIds
			)
		}

		return product
	})
}



/* ================= ROLLBACK CREATE ================= */

export async function rollbackProductRepository(
	productId: number
) {
	db.transaction((tx) => {
		const linkedTags = tx
			.select({ tagId: productTags.tagId })
			.from(productTags)
			.where(eq(productTags.productId, productId))
			.all()

		tx.delete(productMedia)
			.where(eq(productMedia.productId, productId))
			.run()

		tx.delete(productCategories)
			.where(eq(productCategories.productId, productId))
			.run()

		tx.delete(productTags)
			.where(eq(productTags.productId, productId))
			.run()

		tx.delete(products)
			.where(eq(products.id, productId))
			.run()

		for (const { tagId } of linkedTags) {
			const stillLinked = tx
				.select({ tagId: productTags.tagId })
				.from(productTags)
				.where(eq(productTags.tagId, tagId))
				.limit(1)
				.all()

			if (stillLinked.length === 0) {
				tx.delete(tags)
					.where(eq(tags.id, tagId))
					.run()
			}
		}
	})
}



/* ================= GET BY ID ================= */

export async function getProductByIdRepository(
	id: number
) {
	return db.query.products.findFirst({
		where: and(
			eq(products.id, id),
			isNull(products.deletedAt)
		),
		with: {
			productMedia: {
				with: {
					media: true,
				},
				orderBy: [
					asc(productMedia.sortOrder),
				],
			},
			variants: true,
			productCategories: {
				with: {
					category: true,
				},
			},
		},
	})
}



/* ================= GET BY SLUG ================= */

export async function getProductBySlugRepository(
	slug: string
) {
	return db.query.products.findFirst({
		where: and(
			eq(products.slug, slug),
			isNull(products.deletedAt)
		),
		with: {
			productMedia: {
				with: {
					media: true,
				},
				orderBy: [
					asc(productMedia.sortOrder),
				],
			},
			variants: true,
			productCategories: {
				with: {
					category: true,
				},
			},
		},
	})
}



/* ================= GET PRODUCTS ================= */



function buildProductConditions(
	query: ProductQuery
): SQL[] {
	const {
		brands,
		categories,
		categoryMode = "or",

		minPrice,
		maxPrice,

		minDiscount,
		maxDiscount,

		minRating,
		maxRating,

		minRatingCount,
		maxRatingCount,

		inStock,
		minStock,
		maxStock,

		featured,

		createdFrom,
		createdTo,

		publishedFrom,
		publishedTo,
	} = query

	const conditions: SQL[] = [
		eq(products.status, "active"),
		isNull(products.deletedAt),
	]

	/*
	|--------------------------------------------------------------------------
	| Brands
	|--------------------------------------------------------------------------
	*/

if (brands?.length) {
	const normalizedBrands = brands
		.map((brand) => brand.trim().toLowerCase())
		.filter(Boolean)

	if (normalizedBrands.length) {
		conditions.push(
			sql`LOWER(${products.brand}) IN (
				${sql.join(
					normalizedBrands.map(
						(brand) => sql`${brand}`
					),
					sql`, `
				)}
			)`
		)
	}
}

	/*
	|--------------------------------------------------------------------------
	| Price
	|--------------------------------------------------------------------------
	*/

	if (minPrice !== undefined) {
		conditions.push(
			gte(products.price, minPrice)
		)
	}

	if (maxPrice !== undefined) {
		conditions.push(
			lte(products.price, maxPrice)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Discount
	|--------------------------------------------------------------------------
	*/

	if (minDiscount !== undefined) {
		conditions.push(
			gte(products.discount, minDiscount)
		)
	}

	if (maxDiscount !== undefined) {
		conditions.push(
			lte(products.discount, maxDiscount)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Rating
	|--------------------------------------------------------------------------
	*/

	if (minRating !== undefined) {
		conditions.push(
			gte(products.rating, minRating)
		)
	}

	if (maxRating !== undefined) {
		conditions.push(
			lte(products.rating, maxRating)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Rating Count
	|--------------------------------------------------------------------------
	*/

	if (minRatingCount !== undefined) {
		conditions.push(
			gte(products.ratingCount, minRatingCount)
		)
	}

	if (maxRatingCount !== undefined) {
		conditions.push(
			lte(products.ratingCount, maxRatingCount)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Stock
	|--------------------------------------------------------------------------
	*/

	if (inStock === true) {
		conditions.push(
			gte(products.stock, 1)
		)
	}

	if (inStock === false) {
		conditions.push(
			eq(products.stock, 0)
		)
	}

	if (minStock !== undefined) {
		conditions.push(
			gte(products.stock, minStock)
		)
	}

	if (maxStock !== undefined) {
		conditions.push(
			lte(products.stock, maxStock)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Featured
	|--------------------------------------------------------------------------
	*/

	if (featured !== undefined) {
		conditions.push(
			eq(products.isFeatured, featured)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Created At
	|--------------------------------------------------------------------------
	*/

	if (createdFrom) {
		conditions.push(
			gte(products.createdAt, createdFrom)
		)
	}

	if (createdTo) {
		conditions.push(
			lte(products.createdAt, createdTo)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Published At
	|--------------------------------------------------------------------------
	*/

	if (publishedFrom) {
		conditions.push(
			gte(products.publishedAt, publishedFrom)
		)
	}

	if (publishedTo) {
		conditions.push(
			lte(products.publishedAt, publishedTo)
		)
	}

	/*
	|--------------------------------------------------------------------------
	| Categories
	|--------------------------------------------------------------------------
	*/

if (categories?.length) {
  const categorySlugs = categories
    .map((category) => category.trim().toLowerCase())
    .filter(Boolean)

  if (categorySlugs.length) {
    if (categoryMode === "or") {
      conditions.push(sql`EXISTS (
        SELECT 1
        FROM product_categories pc
        INNER JOIN categories c
          ON c.id = pc.category_id
        WHERE pc.product_id = ${products.id}
        AND LOWER(c.slug) IN (
          ${sql.join(
            categorySlugs.map((slug) => sql`${slug}`),
            sql`, `
          )}
        )
        AND c.is_active = 1
        AND c.deleted_at IS NULL
      )`)
    } else {
      for (const categorySlug of categorySlugs) {
        conditions.push(sql`EXISTS (
          SELECT 1
          FROM product_categories pc
          INNER JOIN categories c
            ON c.id = pc.category_id
          WHERE pc.product_id = ${products.id}
          AND LOWER(c.slug) = ${categorySlug}
          AND c.is_active = 1
          AND c.deleted_at IS NULL
        )`)
      }
    }
  }
}

	return conditions
}

















/* ========================================================================== */
/* GET PRODUCTS */
/* ========================================================================== */

export async function getProductsRepository(
	query: ProductQuery = {}
) {
	const {
		search,
		limit = 20,
		offset = 0,
		sortBy = "createdAt",
		sortDirection = "desc",
	} = query

	const conditions = buildProductConditions(query)

	const orderBy =
		sortDirection === "asc"
			? (() => {
					switch (sortBy) {
						case "updatedAt":
							return asc(products.updatedAt)

						case "publishedAt":
							return asc(products.publishedAt)

						case "price":
							return asc(products.price)

						case "rating":
							return asc(products.rating)

						case "ratingCount":
							return asc(products.ratingCount)

						case "name":
							return asc(products.name)

						case "createdAt":
						default:
							return asc(products.createdAt)
					}
				})()
			: (() => {
					switch (sortBy) {
						case "updatedAt":
							return desc(products.updatedAt)

						case "publishedAt":
							return desc(products.publishedAt)

						case "price":
							return desc(products.price)

						case "rating":
							return desc(products.rating)

						case "ratingCount":
							return desc(products.ratingCount)

						case "name":
							return desc(products.name)

						case "createdAt":
						default:
							return desc(products.createdAt)
					}
				})()

	const hasSearch =
		typeof search === "string" &&
		search.trim().length > 0

	/*
	|--------------------------------------------------------------------------
	| Search Mode
	|--------------------------------------------------------------------------
	|
	| All DB filters are applied first.
	| Pagination is intentionally NOT applied here.
	|
	*/

	if (hasSearch) {
		return db.query.products.findMany({
			where: and(...conditions),

			orderBy: [
				orderBy,
				desc(products.id),
			],

			with: {
				productMedia: {
					with: {
						media: true,
					},

					orderBy: [
						asc(productMedia.sortOrder),
					],
				},
			},
		})
	}

	/*
	|--------------------------------------------------------------------------
	| Normal Mode
	|--------------------------------------------------------------------------
	|
	| No search:
	| DB handles pagination directly.
	|
	*/

	return db.query.products.findMany({
		where: and(...conditions),

		orderBy: [
			orderBy,
			desc(products.id),
		],

		limit: Math.min(
			Math.max(limit, 1),
			100
		),

		offset: Math.max(
			offset,
			0
		),

		with: {
			productMedia: {
				with: {
					media: true,
				},

				orderBy: [
					asc(productMedia.sortOrder),
				],
			},
		},
	})
}

















/* ================= PRODUCTS COUNT ================= */

export async function getProductsCountRepository(
	query: ProductQuery = {}
): Promise<number> {
	const conditions = buildProductConditions(query)

	const result = await db
		.select({
			count: sql<number>`COUNT(*)`,
		})
		.from(products)
		.where(and(...conditions))

	return Number(result[0]?.count ?? 0)
}



/* ================= FEATURED PRODUCTS ================= */

export async function getFeaturedProductsRepository(
	limit = 8
) {
	return db.query.products.findMany({
		where: and(
			eq(products.isFeatured, true),
			eq(products.status, "active"),
			isNull(products.deletedAt)
		),
		orderBy: [
			desc(products.createdAt),
		],
		limit,
		with: {
			productMedia: {
				with: {
					media: true,
				},
				orderBy: [
					asc(productMedia.sortOrder),
				],
			},
		},
	})
}



/* ================= ACTIVE PRODUCTS ================= */

export async function getActiveProductsRepository(
	limit = 20,
	offset = 0
) {
	return db.query.products.findMany({
		where: and(
			eq(products.status, "active"),
			isNull(products.deletedAt)
		),
		orderBy: [
			desc(products.createdAt),
		],
		limit,
		offset,
		with: {
			productMedia: {
				with: {
					media: true,
				},
				orderBy: [
					asc(productMedia.sortOrder),
				],
			},
		},
	})
}



/* ================= PRODUCTS BY CATEGORY ================= */

export async function getProductsByCategoryRepository(
	categoryId: number,
	limit = 20,
	offset = 0
) {
	const categoryProducts =
		await db.query.productCategories.findMany({
			where: eq(
				productCategories.categoryId,
				categoryId
			),
			columns: {
				productId: true,
			},
		})

	const productIds =
		categoryProducts.map(
			item => item.productId
		)

	if (productIds.length === 0) {
		return []
	}

	const productsResult =
		await db.query.products.findMany({
			where: and(
				eq(products.status, "active"),
				isNull(products.deletedAt)
			),
			orderBy: [
				desc(products.createdAt),
			],
			limit,
			offset,
			with: {
				productMedia: {
					with: {
						media: true,
					},
					orderBy: [
						asc(productMedia.sortOrder),
					],
				},
				productCategories: {
					with: {
						category: true,
					},
				},
			},
		})

	return productsResult.filter(
		product =>
			productIds.includes(product.id)
	)
}



/* ================= UPDATE ================= */

export async function updateProductRepository(
	id: number,
	data: Partial<NewProduct>
) {
	const [product] = await db
		.update(products)
		.set({
			...data,
			updatedAt: new Date(),
		})
		.where(eq(products.id, id))
		.returning()

	return product
}



/* ================= SOFT DELETE ================= */

export async function deleteProductRepository(
	id: number
) {
	return db.transaction((tx) => {
		const product = tx
			.update(products)
			.set({
				status: "archived",
				deletedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(eq(products.id, id))
			.returning()
			.get()

		if (product) {
			onProductArchivedTx(tx, { productId: id, actorId: null })
		}

		return product
	})
}



/* ================= RESTORE ================= */

export async function restoreProductRepository(
	id: number
) {
	const [product] = await db
		.update(products)
		.set({
			status: "draft",
			deletedAt: null,
			updatedAt: new Date(),
		})
		.where(eq(products.id, id))
		.returning()

	return product
}



/* ================= HARD DELETE ================= */

export async function hardDeleteProductRepository(
	id: number
) {
	const [product] = await db
		.delete(products)
		.where(eq(products.id, id))
		.returning()

	return product
}



/* ================= PRODUCT MEDIA ================= */

export async function getProductMediaRepository(
	productId: number
) {
	return db.query.productMedia.findMany({
		where: eq(
			productMedia.productId,
			productId
		),
		orderBy: [
			asc(productMedia.sortOrder),
		],
		with: {
			media: true,
		},
	})
}



/* ================= PRIMARY MEDIA ================= */

export async function getProductPrimaryMediaRepository(
	productId: number
) {
	return db.query.productMedia.findFirst({
		where: and(
			eq(
				productMedia.productId,
				productId
			),
			eq(
				productMedia.isPrimary,
				true
			)
		),
		with: {
			media: true,
		},
	})
}



/* ================= VARIANTS ================= */

export async function getProductVariantsRepository(
	productId: number
) {
	return db.query.productVariants.findMany({
		where: eq(
			productVariants.productId,
			productId
		),
	})
}





/* ================= POPULAR BRANDS ================= */

/**
 * Navbar quick search: name / SKU / slug only, one row per product, a single
 * correlated media lookup for the thumbnail and a hard limit. No category,
 * variant or rating joins are touched.
 */
export async function quickSearchProductsRepository(
	term: string,
	limit = 6
) {
	const contains = `%${term}%`
	const prefix = `${term}%`

	return db
		.select({
			id: products.id,
			name: products.name,
			slug: products.slug,
			sku: products.sku,
			brand: products.brand,
			price: products.price,
			discount: products.discount,
			/*
			 * Correlated subquery is written with an explicit qualified column: an
			 * interpolated `${products.id}` renders as a bare `"id"` here, which
			 * would bind to the joined media row instead of the product.
			 */
			imageUrl: sql<string | null>`(
				SELECT m.url
				FROM product_media pm
				INNER JOIN media m ON m.id = pm.media_id
				WHERE pm.product_id = products.id
				ORDER BY pm.is_primary DESC, pm.sort_order ASC
				LIMIT 1
			)`,
		})
		.from(products)
		.where(
			and(
				eq(products.status, "active"),
				isNull(products.deletedAt),
				or(
					like(products.name, contains),
					like(products.sku, contains),
					like(products.slug, contains)
				)
			)
		)
		.orderBy(
			sql`CASE WHEN ${products.name} LIKE ${prefix} THEN 0 ELSE 1 END`,
			desc(products.id)
		)
		.limit(limit)
}

export async function getPopularBrandsRepository(
	limit = 8
) {
	return db
		.select({
			name: products.brand,
			productCount: sql<number>`count(*)`,
		})
		.from(products)
		.where(
			and(
				eq(products.status, "active"),
				isNull(products.deletedAt),
				sql`${products.brand} IS NOT NULL`
			)
		)
		.groupBy(products.brand)
		.orderBy(sql`count(*) desc`)
		.limit(limit)
}



/* ==========================================================================
   ADMIN — LIST
   ========================================================================== */

export async function getAdminProductsRepository(
	query: AdminProductListQuery
) {
	const page = Math.max(query.page ?? 1, 1)
	const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 50)

	const conditions = [isNull(products.deletedAt)]

	if (query.search?.trim()) {
		const term = `%${query.search.trim()}%`

		conditions.push(
			or(
				like(products.name, term),
				like(products.sku, term),
				like(products.brand, term)
			) as SQL
		)
	}

	if (query.status && query.status !== "all") {
		conditions.push(eq(products.status, query.status))
	}

	if (query.stock === "out") {
		conditions.push(lte(products.stock, 0))
	} else if (query.stock === "low") {
		conditions.push(
			and(
				gte(products.stock, 1),
				lte(products.stock, 10)
			) as SQL
		)
	} else if (query.stock === "in") {
		conditions.push(gte(products.stock, 1))
	}

	const sortColumn =
		query.sortBy === "name"
			? products.name
			: query.sortBy === "price"
				? products.price
				: query.sortBy === "stock"
					? products.stock
					: query.sortBy === "updatedAt"
						? products.updatedAt
						: products.createdAt

	const orderBy =
		query.sortDirection === "asc"
			? asc(sortColumn)
			: desc(sortColumn)

	const where = and(...conditions)

	const rows = await db
		.select({
			id: products.id,
			name: products.name,
			slug: products.slug,
			sku: products.sku,
			brand: products.brand,
			price: products.price,
			discount: products.discount,
			stock: products.stock,
			status: products.status,
			isFeatured: products.isFeatured,
			createdAt: products.createdAt,
			categoryName: sql<string | null>`(
				SELECT c.name
				FROM categories c
				INNER JOIN product_categories pc
					ON pc.category_id = c.id
				WHERE pc.product_id = ${products.id}
					AND c.deleted_at IS NULL
				ORDER BY c.name
				LIMIT 1
			)`,
			imageUrl: sql<string | null>`(
				SELECT m.url
				FROM product_media pm
				INNER JOIN media m
					ON m.id = pm.media_id
				WHERE pm.product_id = ${products.id}
				ORDER BY pm.is_primary DESC, pm.sort_order ASC, pm.media_id ASC
				LIMIT 1
			)`,
		})
		.from(products)
		.where(where)
		.orderBy(orderBy, desc(products.id))
		.limit(pageSize)
		.offset((page - 1) * pageSize)

	const countRows = await db
		.select({ total: sql<number>`COUNT(*)` })
		.from(products)
		.where(where)

	return {
		rows,
		total: Number(countRows[0]?.total ?? 0),
		page,
		pageSize,
	}
}



/* ==========================================================================
   ADMIN — DETAIL
   ========================================================================== */

export async function getAdminProductDetailRepository(
	id: number
) {
	return db.query.products.findFirst({
		where: and(
			eq(products.id, id),
			isNull(products.deletedAt)
		),
		with: {
			productMedia: {
				with: {
					media: true,
				},
				orderBy: [
					asc(productMedia.sortOrder),
					desc(productMedia.mediaId),
				],
			},
			productCategories: {
				with: {
					category: true,
				},
			},
			productTags: {
				with: {
					tag: true,
				},
			},
		},
	})
}



/* ==========================================================================
   ADMIN — UPDATE
   ========================================================================== */

export async function updateAdminProductRepository(
	id: number,
	data: Partial<NewProduct>,
	categoryIds: number[],
	tagNames: string[],
	adminId?: number
) {
	return db.transaction((tx) => {
		const previous = tx
			.select({
				name: products.name,
				stock: products.stock,
			})
			.from(products)
			.where(eq(products.id, id))
			.get()

		const product = tx
			.update(products)
			.set({
				...data,
				updatedAt: new Date(),
			})
			.where(eq(products.id, id))
			.returning()
			.get()

		if (!product) {
			throw new Error("Product update did not return a row")
		}

		if (
			previous &&
			adminId !== undefined &&
			data.stock !== undefined &&
			Number(data.stock) !== Number(previous.stock)
		) {
			tx.insert(inventoryLogs)
				.values({
					productId: id,
					beforeStock: Number(previous.stock),
					afterStock: Number(data.stock),
					reason: "product_edit",
					createdAt: new Date(),
				})
				.run()

			tx.insert(adminLogs)
				.values({
					adminId,
					action: "INVENTORY_ADJUSTED",
					entity: "product",
					entityId: id,
					description: `موجودی «${previous.name}» از ${previous.stock} به ${data.stock} تغییر کرد (ویرایش محصول).`,
				})
				.run()
		}

		tx.delete(productCategories)
			.where(eq(productCategories.productId, id))
			.run()

		if (categoryIds.length > 0) {
			const validCategories = tx
				.select({ id: categories.id })
				.from(categories)
				.where(
					and(
						inArray(categories.id, categoryIds),
						isNull(categories.deletedAt)
					)
				)
				.all()

			if (validCategories.length > 0) {
				tx.insert(productCategories)
					.values(
						validCategories.map((category) => ({
							productId: id,
							categoryId: category.id,
						}))
					)
					.onConflictDoNothing()
					.run()
			}
		}

		tx.delete(productTags)
			.where(eq(productTags.productId, id))
			.run()

		const tagIds = resolveOrCreateTagIds(tx, tagNames)

		linkTagsToProduct(tx, id, tagIds)

		return product
	})
}



/* ==========================================================================
   ADMIN — STATUS
   ========================================================================== */

export async function updateProductStatusRepository(
	id: number,
	status: "draft" | "active" | "archived"
) {
	const [product] = await db
		.update(products)
		.set({
			status,
			updatedAt: new Date(),
		})
		.where(eq(products.id, id))
		.returning()

	return product
}



/* ==========================================================================
   ADMIN — MEDIA
   ========================================================================== */

export async function getProductMediaRelationRepository(
	productId: number,
	mediaId: number
) {
	return db.query.productMedia.findFirst({
		where: and(
			eq(productMedia.productId, productId),
			eq(productMedia.mediaId, mediaId)
		),
		with: {
			media: true,
		},
	})
}
