import {
	createCategoryRepository,
	deleteCategoryRepository,
	getAdminCategoriesRepository,
	getAdminCategoryRepository,
	getCategoriesRepository,
	getCategoryByIdRepository,
	getCategoryBySlugRepository,
	getCategoryProductCountRepository,
	getTopCategoriesRepository,
	updateCategoryRepository,
	restoreCategoryRepository,
	getPopularCategoriesRepository,
} from "./repository"

import {
	generateCategorySlug,
} from "./slug"

import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  getProductsSharingCategory,
  markDirtyMany,
} from "@/app/feature/recommendation/repository"

import type {
	AdminCategoryItem,
	Category,
	CategoryCardData,
	CategoryErrors,
	CreateCategoryInput,
	UpdateCategoryInput,
} from "./types"



/* ==========================================================================
   HELPERS
   ========================================================================== */

function mapCategory(
	category: Category,
	productCount = 0
): CategoryCardData {
	return {
		id: category.id,
		name: category.name,
		slug: category.slug,
		image: category.image,
		productCount,
	}
}


function createCategoryError(
	field: string,
	message: string
): CategoryErrors {
	return {
		[field]: [message],
	}
}



/* ==========================================================================
   UNIQUE SLUG
   ========================================================================== */

async function generateUniqueCategorySlug(
	name: string,
	excludeId?: number
): Promise<string> {

	const baseSlug = generateCategorySlug(name)

	let slug = baseSlug
	let counter = 1

	while (true) {

		const existing =
			await getCategoryBySlugRepository(slug)

		if (
			!existing ||
			existing.id === excludeId
		) {
			return slug
		}

		slug = `${baseSlug}-${counter}`

		counter++
	}
}



/* ==========================================================================
   GET CATEGORIES
   ========================================================================== */

export async function getCategoriesService() {

	const categories =
		await getCategoriesRepository()

	return Promise.all(
		categories.map(async (category) => {

			const productCount =
				await getCategoryProductCountRepository(
					category.id
				)

			return mapCategory(
				category,
				productCount
			)
		})
	)
}



/* ==========================================================================
   GET HOMEPAGE CATEGORIES (TOP 20 BY PRODUCT COUNT)
   ========================================================================== */

export async function getHomepageCategoriesService(
	limit = 20
): Promise<CategoryCardData[]> {

	const rows =
		await getTopCategoriesRepository(limit)

	return rows.map((row) => ({
		id: row.id,
		name: row.name,
		slug: row.slug,
		image: row.image,
		productCount: Number(row.productCount),
	}))
}



/* ==========================================================================
   GET CATEGORY BY ID
   ========================================================================== */

export async function getCategoryByIdService(
	id: number
) {

	const category =
		await getCategoryByIdRepository(id)

	if (!category) {
		return null
	}

	const productCount =
		await getCategoryProductCountRepository(
			category.id
		)

	return mapCategory(
		category,
		productCount
	)
}



/* ==========================================================================
   GET CATEGORY BY SLUG
   ========================================================================== */

export async function getCategoryBySlugService(
	slug: string
) {

	const category =
		await getCategoryBySlugRepository(slug)

	if (!category) {
		return null
	}

	const productCount =
		await getCategoryProductCountRepository(
			category.id
		)

	return mapCategory(
		category,
		productCount
	)
}



/* ==========================================================================
   CREATE CATEGORY
   ========================================================================== */

export async function createCategoryService(
	input: CreateCategoryInput,
	adminId?: number
) {

	try {

		const name =
			input.name.trim()

		if (!name) {
			return {
				success: false,
				message:
					"نام دسته‌بندی الزامی است.",
				errors:
					createCategoryError(
						"name",
						"نام دسته‌بندی الزامی است."
					),
			}
		}


		const existingName =
			await getAdminCategoriesRepository()

		const nameExists =
			existingName.some(
				category =>
					category.name === name
			)

		if (nameExists) {
			return {
				success: false,
				message:
					"این نام دسته‌بندی قبلاً استفاده شده است.",
				errors:
					createCategoryError(
						"name",
						"این نام دسته‌بندی قبلاً استفاده شده است."
					),
			}
		}


		if (input.parentId !== undefined) {
			const parentExists = existingName.some(
				(category) => category.id === input.parentId
			)

			if (!parentExists) {
				return {
					success: false,
					message:
						"دسته‌بندی والد انتخاب‌شده وجود ندارد.",
					errors:
						createCategoryError(
							"parentId",
							"دسته‌بندی والد انتخاب‌شده وجود ندارد."
						),
				}
			}
		}


		const slug =
			await generateUniqueCategorySlug(
				input.slug?.trim() || name
			)


		const category =
			await createCategoryRepository({

				name,

				slug,

				image:
					input.image ?? null,

				parentId:
					input.parentId ?? null,

				description:
					input.description ?? null,

				sortOrder:
					input.sortOrder ?? 0,

				isActive:
					input.isActive ?? true,

				seoTitle:
					input.seoTitle ?? null,

				seoDescription:
					input.seoDescription ?? null,
			})


		if (adminId) {
			db.insert(adminLogs)
				.values({
					adminId,
					action: "CATEGORY_CREATED",
					entity: "category",
					entityId: category.id,
					description: `دسته‌بندی «${category.name}» ایجاد شد.`,
					metadata: JSON.stringify({
						after: {
							name: category.name,
							slug: category.slug,
							parentId: category.parentId,
							isActive: category.isActive,
						},
					}),
				})
				.run()
		}

		return {
			success: true,
			category:
				mapCategory(
					category,
					0
				),
		}

	} catch (error) {
		console.error(
			"[createCategoryService]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام ایجاد دسته‌بندی رخ داد.",
		}
	}
}



/* ==========================================================================
   UPDATE CATEGORY
   ========================================================================== */

export async function updateCategoryService(
	id: number,
	input: UpdateCategoryInput,
	adminId?: number
) {

	try {

		const existing =
			await getCategoryByIdRepository(id)

		if (!existing) {
			return {
				success: false,
				message:
					"دسته‌بندی موردنظر پیدا نشد.",
			}
		}


		const name =
			input.name?.trim() ??
			existing.name


		if (!name) {
			return {
				success: false,
				message:
					"نام دسته‌بندی الزامی است.",
				errors:
					createCategoryError(
						"name",
						"نام دسته‌بندی الزامی است."
					),
			}
		}


		const categories =
			await getAdminCategoriesRepository()

		const duplicateName =
			categories.some(
				category =>
					category.name === name &&
					category.id !== id
			)

		if (duplicateName) {
			return {
				success: false,
				message:
					"این نام دسته‌بندی قبلاً استفاده شده است.",
				errors:
					createCategoryError(
						"name",
						"این نام دسته‌بندی قبلاً استفاده شده است."
					),
			}
		}


		if (input.parentId !== undefined) {
			if (input.parentId === id) {
				return {
					success: false,
					message:
						"دسته‌بندی نمی‌تواند والد خودش باشد.",
					errors:
						createCategoryError(
							"parentId",
							"دسته‌بندی نمی‌تواند والد خودش باشد."
						),
				}
			}

			const parentExists = categories.some(
				(category) => category.id === input.parentId
			)

			if (!parentExists) {
				return {
					success: false,
					message:
						"دسته‌بندی والد انتخاب‌شده وجود ندارد.",
					errors:
						createCategoryError(
							"parentId",
							"دسته‌بندی والد انتخاب‌شده وجود ندارد."
						),
				}
			}

			const parentById = new Map(
				categories.map((category) => [
					category.id,
					category.parentId,
				])
			)

			let cursor: number | null = input.parentId
			const visited = new Set<number>()

			while (cursor !== null && !visited.has(cursor)) {
				if (cursor === id) {
					return {
						success: false,
						message:
							"انتخاب این والد باعث ایجاد چرخه در ساختار دسته‌بندی می‌شود.",
						errors:
							createCategoryError(
								"parentId",
								"انتخاب این والد باعث ایجاد چرخه در ساختار دسته‌بندی می‌شود."
							),
					}
				}

				visited.add(cursor)
				cursor = parentById.get(cursor) ?? null
			}
		}


		let slug = existing.slug


		if (
			input.slug?.trim() &&
			input.slug.trim() !== existing.slug
		) {

			slug =
				await generateUniqueCategorySlug(
					input.slug.trim(),
					id
				)
		}


		if (
			input.name &&
			input.name.trim() !== existing.name &&
			!input.slug?.trim()
		) {

			slug =
				await generateUniqueCategorySlug(
					name,
					id
				)
		}


		const category =
			await updateCategoryRepository(
				id,
				{
					name,

					slug,

					image:
						input.image ??
						existing.image,

					parentId:
						input.parentId ??
						existing.parentId,

					description:
						input.description ??
						existing.description,

					sortOrder:
						input.sortOrder ??
						existing.sortOrder,

					isActive:
						input.isActive ??
						existing.isActive,

					seoTitle:
						input.seoTitle ??
						existing.seoTitle,

					seoDescription:
						input.seoDescription ??
						existing.seoDescription,
				}
			)


		if (!category) {
			return {
				success: false,
				message:
					"بروزرسانی دسته‌بندی انجام نشد.",
			}
		}


		if (adminId) {
			db.insert(adminLogs)
				.values({
					adminId,
					action: "CATEGORY_UPDATED",
					entity: "category",
					entityId: category.id,
					description: `دسته‌بندی «${category.name}» ویرایش شد.`,
					metadata: JSON.stringify({
						before: {
							name: existing.name,
							slug: existing.slug,
							parentId: existing.parentId,
							isActive: existing.isActive,
						},
						after: {
							name: category.name,
							slug: category.slug,
							parentId: category.parentId,
							isActive: category.isActive,
						},
					}),
				})
				.run()
		}


		await markDirtyMany(
			await getProductsSharingCategory(id),
			"category_changed"
		).catch(() => {})

		const productCount =
			await getCategoryProductCountRepository(
				category.id
			)


		return {
			success: true,
			category:
				mapCategory(
					category,
					productCount
				),
		}

	} catch (error) {

		console.error(
			"[updateCategoryService]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام بروزرسانی دسته‌بندی رخ داد.",
		}
	}
}



/* ==========================================================================
   DELETE CATEGORY
   ========================================================================== */

export async function deleteCategoryService(
	id: number,
	adminId?: number
) {

	try {

		const category =
			await getCategoryByIdRepository(id)

		if (!category) {
			return {
				success: false,
				message:
					"دسته‌بندی موردنظر پیدا نشد.",
			}
		}

		const allCategories =
			await getAdminCategoriesRepository()

		const hasChildren = allCategories.some(
			(item) => item.parentId === id
		)

		if (hasChildren) {
			return {
				success: false,
				message:
					"ابتدا زیردسته‌های این دسته‌بندی را حذف یا جابه‌جا کنید.",
			}
		}


		await markDirtyMany(
			await getProductsSharingCategory(id),
			"category_deleted"
		).catch(() => {})

		const deleted =
			await deleteCategoryRepository(id)


		if (!deleted) {
			return {
				success: false,
				message:
					"حذف دسته‌بندی انجام نشد.",
			}
		}


		if (adminId) {
			db.insert(adminLogs)
				.values({
					adminId,
					action: "CATEGORY_DELETED",
					entity: "category",
					entityId: id,
					description: `دسته‌بندی «${category.name}» حذف شد.`,
					metadata: JSON.stringify({
						before: {
							name: category.name,
							slug: category.slug,
							parentId: category.parentId,
						},
					}),
				})
				.run()
		}


		return {
			success: true,
			message:
				"دسته‌بندی با موفقیت حذف شد.",
		}

	} catch (error) {

		console.error(
			"[deleteCategoryService]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام حذف دسته‌بندی رخ داد.",
		}
	}
}



/* ==========================================================================
   RESTORE CATEGORY
   ========================================================================== */

export async function restoreCategoryService(
	id: number
) {

	try {

		const category =
			await getCategoryByIdRepository(id)

		if (!category) {
			return {
				success: false,
				message:
					"دسته‌بندی موردنظر پیدا نشد.",
			}
		}


		const restored =
			await restoreCategoryRepository(id)


		if (!restored) {
			return {
				success: false,
				message:
					"بازیابی دسته‌بندی انجام نشد.",
			}
		}


		const productCount =
			await getCategoryProductCountRepository(
				id
			)


		return {
			success: true,
			category:
				mapCategory(
					restored,
					productCount
				),
		}

	} catch (error) {

		console.error(
			"[restoreCategoryService]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام بازیابی دسته‌بندی رخ داد.",
		}
	}
}






export async function getPopularCategories(
	limit = 100
) {
	return getPopularCategoriesRepository(limit)
}



/* ==========================================================================
   ADMIN — LIST
   ========================================================================== */

export async function getAdminCategoriesService(): Promise<
	AdminCategoryItem[]
> {
	const rows = await getAdminCategoriesRepository()

	return rows.map((row) => ({
		...row,
		isActive: Boolean(row.isActive),
		productCount: Number(row.productCount),
	}))
}



/* ==========================================================================
   ADMIN — SINGLE
   ========================================================================== */

export async function getAdminCategoryService(
	id: number
): Promise<AdminCategoryItem | null> {
	if (!Number.isInteger(id) || id <= 0) {
		return null
	}

	const row = await getAdminCategoryRepository(id)

	if (!row) {
		return null
	}

	return {
		...row,
		isActive: Boolean(row.isActive),
		productCount: Number(row.productCount),
	}
}