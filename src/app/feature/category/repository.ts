import { db } from "@/db"

import {
	categories,
	productCategories,
	products,
} from "@/db/schema"

import {
	and,
	asc,
	desc,
	eq,
	isNotNull,
	isNull,
	sql,
} from "drizzle-orm"

import type { NewCategory } from "./types"



/* ==========================================================================
   CREATE
   ========================================================================== */

export async function createCategoryRepository(
	data: NewCategory
) {
	const [category] = await db
		.insert(categories)
		.values(data)
		.returning()

	return category
}



/* ==========================================================================
   GET BY ID
   ========================================================================== */

export async function getCategoryByIdRepository(
	id: number
) {
	return db.query.categories.findFirst({
		where: and(
			eq(categories.id, id),
			isNull(categories.deletedAt)
		),
	})
}



/* ==========================================================================
   GET BY NAME
   ========================================================================== */

export async function getCategoryByNameRepository(
	name: string
) {
	return db.query.categories.findFirst({
		where: and(
			eq(categories.name, name),
			isNull(categories.deletedAt)
		),
	})
}



/* ==========================================================================
   GET BY SLUG
   ========================================================================== */

export async function getCategoryBySlugRepository(
	slug: string
) {
	return db.query.categories.findFirst({
		where: and(
			eq(categories.slug, slug),
			isNull(categories.deletedAt)
		),
	})
}



/* ==========================================================================
   GET ALL
   ========================================================================== */

export async function getCategoriesRepository() {
	return db.query.categories.findMany({
		where: and(
			eq(categories.isActive, true),
			isNull(categories.deletedAt)
		),

		orderBy: [
			asc(categories.sortOrder),
			asc(categories.name),
		],
	})
}



/* ==========================================================================
   GET WITH PRODUCTS
   ========================================================================== */

export async function getCategoryWithProductsRepository(
  id: number,
  limit = 20,
  offset = 0
) {
  const category = await db.query.categories.findFirst({
    where: and(
      eq(categories.id, id),
      isNull(categories.deletedAt)
    ),
  })

  if (!category) {
    return undefined
  }

  const resproductCategories =
    await db.query.productCategories.findMany({
      where: eq(productCategories.categoryId, id),

      limit,
      offset,

      with: {
        product: {
          with: {
            productMedia: {
              with: {
                media: true,
              },
              orderBy: (productMedia, { asc }) => [
                asc(productMedia.sortOrder),
              ],
            },
          },
        },
      },
    })

  return {
    ...category,
    resproductCategories,
  }
}



/* ==========================================================================
   GET CATEGORY PRODUCTS
   ========================================================================== */

export async function getCategoryProductsRepository(
	categoryId: number,
	limit = 20,
	offset = 0
) {
	return db.query.productCategories.findMany({
		where: eq(
			productCategories.categoryId,
			categoryId
		),

		limit,
		offset,

		with: {
			product: {
				with: {
					productMedia: {
						with: {
							media: true,
						},

						orderBy: (
							productMedia,
							{ asc }
						) => [
							asc(
								productMedia.sortOrder
							),
						],
					},
				},
			},
		},
	})
}



/* ==========================================================================
   GET ACTIVE CATEGORY PRODUCTS
   ========================================================================== */

export async function getActiveCategoryProductsRepository(
	categoryId: number,
	limit = 20,
	offset = 0
) {
	const result =
		await getCategoryProductsRepository(
			categoryId,
			limit,
			offset
		)

	return result.filter(
		(item) =>
			item.product.status === "active" &&
			item.product.deletedAt === null
	)
}



/* ==========================================================================
   PRODUCT COUNT
   ========================================================================== */

export async function getCategoryProductCountRepository(
	categoryId: number
) {
	const result =
		await db.query.productCategories.findMany({
			where: eq(
				productCategories.categoryId,
				categoryId
			),

			with: {
				product: true,
			},
		})

	return result.filter(
		(item) =>
			item.product.status === "active" &&
			item.product.deletedAt === null
	).length
}



/* ==========================================================================
   ADMIN — LIST
   ========================================================================== */

export async function getAdminCategoriesRepository() {
	return db
		.select({
			id: categories.id,
			name: categories.name,
			slug: categories.slug,
			image: categories.image,
			parentId: categories.parentId,
			parentName: sql<string | null>`(
				SELECT parent.name
				FROM categories parent
				WHERE parent.id = ${categories.parentId}
			)`,
			description: categories.description,
			sortOrder: categories.sortOrder,
			isActive: categories.isActive,
			seoTitle: categories.seoTitle,
			seoDescription: categories.seoDescription,
			productCount: sql<number>`(
				SELECT COUNT(DISTINCT pc.product_id)
				FROM product_categories pc
				INNER JOIN products pr
					ON pr.id = pc.product_id
				WHERE pc.category_id = ${categories.id}
					AND pr.deleted_at IS NULL
			)`,
		})
		.from(categories)
		.where(isNull(categories.deletedAt))
		.orderBy(
			asc(categories.sortOrder),
			asc(categories.name)
		)
}



/* ==========================================================================
   ADMIN — SINGLE
   ========================================================================== */

export async function getAdminCategoryRepository(
	id: number
) {
	const rows = await db
		.select({
			id: categories.id,
			name: categories.name,
			slug: categories.slug,
			image: categories.image,
			parentId: categories.parentId,
			parentName: sql<string | null>`(
				SELECT parent.name
				FROM categories parent
				WHERE parent.id = ${categories.parentId}
			)`,
			description: categories.description,
			sortOrder: categories.sortOrder,
			isActive: categories.isActive,
			seoTitle: categories.seoTitle,
			seoDescription: categories.seoDescription,
			productCount: sql<number>`(
				SELECT COUNT(DISTINCT pc.product_id)
				FROM product_categories pc
				INNER JOIN products pr
					ON pr.id = pc.product_id
				WHERE pc.category_id = ${categories.id}
					AND pr.deleted_at IS NULL
			)`,
		})
		.from(categories)
		.where(
			and(
				eq(categories.id, id),
				isNull(categories.deletedAt)
			)
		)
		.limit(1)

	return rows[0] ?? null
}



/* ==========================================================================
   UPDATE
   ========================================================================== */

export async function updateCategoryRepository(
	id: number,
	data: Partial<NewCategory>
) {
	const [category] = await db
		.update(categories)
		.set({
			...data,
			updatedAt: new Date(),
		})
		.where(eq(categories.id, id))
		.returning()

	return category
}



/* ==========================================================================
   SOFT DELETE
   ========================================================================== */

export async function deleteCategoryRepository(
	id: number
) {
	return db.transaction((tx) => {
		const category = tx
			.update(categories)
			.set({
				isActive: false,
				deletedAt: new Date(),
				updatedAt: new Date(),
			})
			.where(eq(categories.id, id))
			.returning()
			.get()

		if (category) {
			tx.delete(productCategories)
				.where(eq(productCategories.categoryId, id))
				.run()
		}

		return category
	})
}



/* ==========================================================================
   RESTORE
   ========================================================================== */

export async function restoreCategoryRepository(
	id: number
) {
	const [category] = await db
		.update(categories)
		.set({
			isActive: true,
			deletedAt: null,
			updatedAt: new Date(),
		})
		.where(eq(categories.id, id))
		.returning()

	return category
}



/* ==========================================================================
   EXISTS
   ========================================================================== */

export async function categoryExistsRepository(
	id: number
) {
	const category =
		await db.query.categories.findFirst({
			where: and(
				eq(categories.id, id),
				isNull(categories.deletedAt)
			),

			columns: {
				id: true,
			},
		})

	return Boolean(category)
}



/* ==========================================================================
   NAME EXISTS
   ========================================================================== */

export async function categoryNameExistsRepository(
	name: string,
	excludeId?: number
) {
	const category =
		await db.query.categories.findFirst({
			where: and(
				eq(categories.name, name),
				isNull(categories.deletedAt)
			),

			columns: {
				id: true,
			},
		})

	if (!category) {
		return false
	}

	return excludeId
		? category.id !== excludeId
		: true
}



/* ==========================================================================
   SLUG EXISTS
   ========================================================================== */

export async function categorySlugExistsRepository(
	slug: string,
	excludeId?: number
) {
	const category =
		await db.query.categories.findFirst({
			where: and(
				eq(categories.slug, slug),
				isNull(categories.deletedAt)
			),

			columns: {
				id: true,
			},
		})

	if (!category) {
		return false
	}

	return excludeId
		? category.id !== excludeId
		: true
}












/* ==========================================================================
   HOMEPAGE SIDEBAR — TOP CATEGORIES
   ========================================================================== */

/**
 * Returns the categories that hold the most eligible products for the homepage
 * sidebar. One aggregate query is used instead of loading every category and
 * counting per row (the previous N+1 path). Only active, non-deleted categories
 * with at least one active, non-deleted product are considered. Ties are broken
 * deterministically by sort order, name and id so desktop and mobile always
 * receive the same list.
 */
export async function getTopCategoriesRepository(
	limit = 20
) {
	const productCount = sql<number>`
		count(distinct ${products.id})
	`

	return db
		.select({
			id: categories.id,
			name: categories.name,
			slug: categories.slug,
			image: categories.image,
			productCount,
		})
		.from(categories)
		.innerJoin(
			productCategories,
			eq(productCategories.categoryId, categories.id)
		)
		.innerJoin(
			products,
			and(
				eq(products.id, productCategories.productId),
				eq(products.status, "active"),
				isNull(products.deletedAt)
			)
		)
		.where(
			and(
				eq(categories.isActive, true),
				isNull(categories.deletedAt)
			)
		)
		.groupBy(
			categories.id,
			categories.name,
			categories.slug,
			categories.image,
			categories.sortOrder
		)
		.having(sql`count(distinct ${products.id}) > 0`)
		.orderBy(
			desc(productCount),
			asc(categories.sortOrder),
			asc(categories.name),
			asc(categories.id)
		)
		.limit(limit)
}



export async function getPopularCategoriesRepository(
	limit = 100
) {
	return db
		.select({
			name: categories.name,
			slug: categories.slug,
			productCount: sql<number>`
				count(distinct ${products.id})
			`,
		})
		.from(categories)
		.leftJoin(
			productCategories,
			sql`
				${productCategories.categoryId}
				=
				${categories.id}
			`
		)
		.leftJoin(
			products,
			and(
				eq(products.status, "active"),
				isNull(products.deletedAt),
				isNotNull(products.brand),
				sql`${products.brand} <> ''`
			)
		)
		.where(
			and(
				eq(products.status, "active"),
				isNull(products.deletedAt),
				isNotNull(products.brand),
				sql`${products.brand} <> ''`
			)
		)
		.groupBy(
			categories.id,
			categories.name,
			categories.slug
		)
		.orderBy(
			desc(
				sql`
					count(distinct ${products.id})
				`
			),
			categories.name
		)
		.limit(limit)
}