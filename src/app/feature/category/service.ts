import {
	createCategoryRepository,
	deleteCategoryRepository,
	getCategoriesRepository,
	getCategoryByIdRepository,
	getCategoryBySlugRepository,
	getCategoryProductCountRepository,
	updateCategoryRepository,
	restoreCategoryRepository,
	getPopularCategoriesRepository,
} from "./repository"

import {
	generateCategorySlug,
} from "./slug"

import type {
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
	input: CreateCategoryInput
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
			await getCategoriesRepository()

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
	input: UpdateCategoryInput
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
			await getCategoriesRepository()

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


		const deleted =
			await deleteCategoryRepository(id)


		if (!deleted) {
			return {
				success: false,
				message:
					"حذف دسته‌بندی انجام نشد.",
			}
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