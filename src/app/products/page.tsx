// src/app/products/page.tsx

import { getPopularBrands, getProducts } from "@/app/feature/product/service"
import ProductsPage from "@/app/feature/product/components/ProductsPage"

import type {
	ProductCategoryMode,
	ProductQuery,
	ProductSortDirection,
	ProductSortField,
} from "@/app/feature/product/types"
import { getPopularCategories } from "../feature/category/service"

interface ProductsRouteProps {
	searchParams: Promise<{
		[key: string]: string | string[] | undefined
	}>
}

export default async function ProductsRoute({
	searchParams,
}: ProductsRouteProps) {
	const params = await searchParams

	const query: ProductQuery = {
		search: getString(params.search),

		brands:
			getArray(params.brands) ??
			getArray(params.brand),

		categories:
			getArray(params.categories) ??
			getArray(params.category),

		categoryMode:
			params.categoryMode === "and"
				? "and"
				: "or",

		minPrice: getNumber(params.minPrice),
		maxPrice: getNumber(params.maxPrice),

		minDiscount:
			getNumber(params.minDiscount),
		maxDiscount:
			getNumber(params.maxDiscount),

		minRating:
			getNumber(params.minRating),
		maxRating:
			getNumber(params.maxRating),

		minRatingCount:
			getNumber(params.minRatingCount),
		maxRatingCount:
			getNumber(params.maxRatingCount),

		inStock:
			getBoolean(params.inStock),

		minStock:
			getNumber(params.minStock),
		maxStock:
			getNumber(params.maxStock),

		featured:
			getBoolean(params.featured),

		createdFrom:
			getDate(params.createdFrom),
		createdTo:
			getDate(params.createdTo),

		publishedFrom:
			getDate(params.publishedFrom),
		publishedTo:
			getDate(params.publishedTo),

		limit: 20,
		offset: 0,

		sortBy:
			getSortBy(params.sortBy),

		sortDirection:
			getSortDirection(
				params.sortDirection
			),
	}

const [
	initialProducts,
	brands,
	categories,
] = await Promise.all([
	getProducts(query),
	getPopularBrands(100),
	getPopularCategories(100),
])

return (
	<ProductsPage
		initialProducts={initialProducts}
		initialQuery={query}
		brands={brands}
		categories={categories}
	/>
)
}

function getString(
	value: string | string[] | undefined
): string | undefined {
	const result = Array.isArray(value)
		? value[0]
		: value

	return result?.trim() || undefined
}

function getArray(
	value: string | string[] | undefined
): string[] | undefined {
	if (!value) {
		return undefined
	}

	const result = (
		Array.isArray(value)
			? value
			: [value]
	)
		.flatMap((item) => item.split(","))
		.map((item) => item.trim())
		.filter(Boolean)

	return result.length
		? result
		: undefined
}

function getNumber(
	value: string | string[] | undefined
): number | undefined {
	const stringValue = getString(value)

	if (!stringValue) {
		return undefined
	}

	const numberValue = Number(stringValue)

	return Number.isFinite(numberValue)
		? numberValue
		: undefined
}

function getBoolean(
	value: string | string[] | undefined
): boolean | undefined {
	const stringValue = getString(value)

	if (stringValue === "true" || stringValue === "1") {
		return true
	}

	if (stringValue === "false" || stringValue === "0") {
		return false
	}

	return undefined
}

function getDate(
	value: string | string[] | undefined
): Date | undefined {
	const stringValue = getString(value)

	if (!stringValue) {
		return undefined
	}

	const date = new Date(stringValue)

	return Number.isNaN(date.getTime())
		? undefined
		: date
}

function getSortBy(
	value: string | string[] | undefined
): ProductSortField {
	const stringValue = getString(value)

	const validFields: ProductSortField[] = [
		"createdAt",
		"updatedAt",
		"publishedAt",
		"price",
		"rating",
		"ratingCount",
		"name",
	]

	return validFields.includes(
		stringValue as ProductSortField
	)
		? (stringValue as ProductSortField)
		: "createdAt"
}

function getSortDirection(
	value: string | string[] | undefined
): ProductSortDirection {
	return getString(value) === "asc"
		? "asc"
		: "desc"
}