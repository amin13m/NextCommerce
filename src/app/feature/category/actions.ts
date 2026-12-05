"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
	createCategoryService,
	deleteCategoryService,
	getCategoriesService,
	getCategoryByIdService,
	updateCategoryService,
} from "./service"

import type {
	CategoryActionState,
	CreateCategoryInput,
	UpdateCategoryInput,
} from "./types"

/* ==========================================================================
   CREATE
   ========================================================================== */

export async function createCategoryAction(
	_prevState: CategoryActionState,
	formData: FormData
): Promise<CategoryActionState> {
	const admin = await requirePermission("categories.create")

	try {
		const input: CreateCategoryInput = {
			name: String(
				formData.get("name") ?? ""
			).trim(),

			slug:
				String(
					formData.get("slug") ?? ""
				).trim() || undefined,

			description:
				String(
					formData.get("description") ?? ""
				).trim() || undefined,

			image:
				String(
					formData.get("image") ?? ""
				).trim() || undefined,

			parentId:
				formData.get("parentId")
					? Number(formData.get("parentId"))
					: undefined,

			sortOrder:
				formData.get("sortOrder")
					? Number(formData.get("sortOrder"))
					: 0,

			isActive:
				formData.get("isActive") === "true" ||
				formData.get("isActive") === "on",

			seoTitle:
				String(
					formData.get("seoTitle") ?? ""
				).trim() || undefined,

			seoDescription:
				String(
					formData.get("seoDescription") ?? ""
				).trim() || undefined,
		}

		const result =
			await createCategoryService(input, admin.id)

		if (!result.success) {
			return {
				success: false,
				message: result.message,
				errors: result.errors,
			}
		}

		revalidatePath("/admin")
		revalidatePath("/admin/categories")

		return {
			success: true,
			message: "دسته‌بندی با موفقیت ایجاد شد.",
			category: result.category,
		}
	} catch (error) {
		console.error(
			"[createCategoryAction]",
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
   UPDATE
   ========================================================================== */

export async function updateCategoryAction(
	_prevState: CategoryActionState,
	formData: FormData
): Promise<CategoryActionState> {
	const admin = await requirePermission("categories.update")

	try {
		const id = Number(
			formData.get("id")
		)

		if (!Number.isInteger(id) || id <= 0) {
			return {
				success: false,
				message:
					"شناسه دسته‌بندی معتبر نیست.",
			}
		}

		const input: UpdateCategoryInput = {
			name:
				String(
					formData.get("name") ?? ""
				).trim(),

			slug:
				String(
					formData.get("slug") ?? ""
				).trim() || undefined,

			description:
				String(
					formData.get("description") ?? ""
				).trim() || undefined,

			image:
				String(
					formData.get("image") ?? ""
				).trim() || undefined,

			parentId:
				formData.get("parentId")
					? Number(formData.get("parentId"))
					: undefined,

			sortOrder:
				formData.get("sortOrder")
					? Number(formData.get("sortOrder"))
					: undefined,

			isActive:
				formData.get("isActive") === "true" ||
				formData.get("isActive") === "on",

			seoTitle:
				String(
					formData.get("seoTitle") ?? ""
				).trim() || undefined,

			seoDescription:
				String(
					formData.get("seoDescription") ?? ""
				).trim() || undefined,
		}

		const result =
			await updateCategoryService(
				id,
				input,
				admin.id
			)

		if (!result.success) {
			return {
				success: false,
				message: result.message,
				errors: result.errors,
			}
		}

		revalidatePath("/admin")
		revalidatePath("/admin/categories")
		revalidatePath(`/admin/categories/${id}/edit`)

		return {
			success: true,
			message:
				"دسته‌بندی با موفقیت بروزرسانی شد.",
			category: result.category,
		}
	} catch (error) {
		console.error(
			"[updateCategoryAction]",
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
   DELETE
   ========================================================================== */

export async function deleteCategoryAction(
	id: number
): Promise<CategoryActionState> {
	const admin = await requirePermission("categories.delete")

	try {
		if (!Number.isInteger(id) || id <= 0) {
			return {
				success: false,
				message:
					"شناسه دسته‌بندی معتبر نیست.",
			}
		}

		const result =
			await deleteCategoryService(id, admin.id)

		if (!result.success) {
			return {
				success: false,
				message: result.message,
			}
		}

		revalidatePath("/admin")
		revalidatePath("/admin/categories")

		return {
			success: true,
			message:
				"دسته‌بندی با موفقیت حذف شد.",
		}
	} catch (error) {
		console.error(
			"[deleteCategoryAction]",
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
   GET BY ID
   ========================================================================== */

export async function getCategoryAction(
	id: number
): Promise<CategoryActionState> {
	await requirePermission("categories.view")

	try {
		if (!Number.isInteger(id) || id <= 0) {
			return {
				success: false,
				message:
					"شناسه دسته‌بندی معتبر نیست.",
			}
		}

		const category =
			await getCategoryByIdService(id)

		if (!category) {
			return {
				success: false,
				message:
					"دسته‌بندی موردنظر پیدا نشد.",
			}
		}

		return {
			success: true,
			category,
		}
	} catch (error) {
		console.error(
			"[getCategoryAction]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام دریافت دسته‌بندی رخ داد.",
		}
	}
}

/* ==========================================================================
   GET ALL
   ========================================================================== */

export async function getCategoriesAction(): Promise<CategoryActionState> {
	await requirePermission("categories.view")

	try {
		const categories =
			await getCategoriesService()

		return {
			success: true,
			categories,
		}
	} catch (error) {
		console.error(
			"[getCategoriesAction]",
			error
		)

		return {
			success: false,
			message:
				"خطایی هنگام دریافت دسته‌بندی‌ها رخ داد.",
			categories: [],
		}
	}
}