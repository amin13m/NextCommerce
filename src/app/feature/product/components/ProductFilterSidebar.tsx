"use client"

import {
	Tag,
	Folder,
	Banknote,
	Percent,
	Star,
	MessageCircle,
	Package,
	ArrowDownUp,
	RotateCcw,
} from "lucide-react"


import { useEffect, useMemo, useState } from "react"

import {
	Card,
	CardHeader,
	CardContent,
	Input,
	Label,
	Select,
	Checkbox,
	Button,
	FilterAutocomplete,
} from "@/components/ui"

import { cn } from "@/lib/utils"

import {
	usePathname,
	useRouter,
	useSearchParams,
} from "next/navigation"


interface ProductFilterSidebarProps {
	className?: string

	infiniteScroll?: boolean

	onInfiniteScrollChange?: (
		value: boolean
	) => void

	brands?: {
		name: string
		slug: string
		productCount: number
	}[]

	categories?: {
		name: string
		slug: string
	}[]
}


/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getQueryValue(
	searchParams: URLSearchParams,
	key: string
): string {

	if (key === "brands") {
		return (
			searchParams.get("brands") ??
			searchParams.get("brand") ??
			""
		)
	}

	if (key === "categories") {
		return (
			searchParams.get("categories") ??
			searchParams.get("category") ??
			""
		)
	}

	return searchParams.get(key) ?? ""
}


function getSearchWordCount(
	value: string
): number {

	const trimmed = value.trim()

	if (!trimmed) {
		return 0
	}

	return trimmed
		.split(/\s+/)
		.filter(Boolean)
		.length
}


/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function ProductFilterSidebar({
	className,
	infiniteScroll = false,
	onInfiniteScrollChange,
	brands = [],
	categories = [],
}: ProductFilterSidebarProps) {

	const router = useRouter()

	const pathname = usePathname()

	const searchParams =
		useSearchParams()


	/* ---------------------------------------------------------------------- */
	/* Search                                                                  */
	/* ---------------------------------------------------------------------- */

	const [searchValue, setSearchValue] =
		useState("")


	useEffect(() => {
		setSearchValue(
			searchParams.get("search") ?? ""
		)
	}, [searchParams])


	/* ---------------------------------------------------------------------- */
	/* Brand                                                                    */
	/* ---------------------------------------------------------------------- */

	const brandValue = getQueryValue(
		searchParams,
		"brands"
	)

	const [brandInput, setBrandInput] =
		useState(brandValue)

	const [brandFocused, setBrandFocused] =
		useState(false)


	useEffect(() => {
		setBrandInput(brandValue)
	}, [brandValue])


	/* ---------------------------------------------------------------------- */
	/* Category                                                                 */
	/* ---------------------------------------------------------------------- */

	const categoryValue =
		getQueryValue(
			searchParams,
			"categories"
		)

	const [categoryInput, setCategoryInput] =
		useState(categoryValue)

	const [categoryFocused, setCategoryFocused] =
		useState(false)


	useEffect(() => {
		setCategoryInput(categoryValue)
	}, [categoryValue])


	/* ---------------------------------------------------------------------- */
	/* Suggestions                                                              */
	/* ---------------------------------------------------------------------- */

	const filteredBrands = useMemo(() => {
		const query = brandInput.trim().toLowerCase()

		if (!query) {
			return brands
		}

		return brands.filter((brand) =>
			brand.name.toLowerCase().includes(query)
		)
	}, [brands, brandInput])


	const filteredCategories = useMemo(() => {
		const query = categoryInput.trim().toLowerCase()

		if (!query) {
			return categories
		}

		return categories.filter((category) =>
			category.name.toLowerCase().includes(query)
		)
	}, [categories, categoryInput])


	/* ---------------------------------------------------------------------- */
	/* Query                                                                    */
	/* ---------------------------------------------------------------------- */

	function replaceQuery(
		params: URLSearchParams
	) {

		const query =
			params.toString()

		router.replace(
			query
				? `${pathname}?${query}`
				: pathname
		)
	}


	function updateQuery(
		key: string,
		value?: string
	) {

		const params =
			new URLSearchParams(
				searchParams.toString()
			)

		params.delete("offset")


		if (key === "brands") {
			params.delete("brand")
			params.delete("brands")
		}


		if (key === "categories") {
			params.delete("category")
			params.delete("categories")
		}


		const trimmedValue =
			value?.trim() ?? ""


		if (trimmedValue) {
			params.set(
				key,
				trimmedValue
			)
		} else {
			params.delete(key)
		}


		replaceQuery(params)
	}


	/* ---------------------------------------------------------------------- */
	/* Search                                                                   */
	/* ---------------------------------------------------------------------- */

	function updateSearch(
		value: string
	) {

		const trimmedValue =
			value.trim()


		if (
			trimmedValue &&
			getSearchWordCount(
				trimmedValue
			) < 2
		) {
			return
		}


		const params =
			new URLSearchParams(
				searchParams.toString()
			)


		params.delete("offset")


		if (trimmedValue) {

			params.set(
				"search",
				trimmedValue
			)

		} else {

			params.delete(
				"search"
			)
		}


		replaceQuery(params)
	}


	/* ---------------------------------------------------------------------- */
	/* Checkbox                                                                 */
	/* ---------------------------------------------------------------------- */

	function updateCheckbox(
		key: string,
		checked: boolean
	) {

		updateQuery(
			key,
			checked
				? "true"
				: undefined
		)
	}


	/* ---------------------------------------------------------------------- */
	/* Clear                                                                    */
	/* ---------------------------------------------------------------------- */

	function clearFilters() {

		router.replace(
			pathname
		)
	}


	/* ---------------------------------------------------------------------- */
	/* Values                                                                   */
	/* ---------------------------------------------------------------------- */

	const minPriceValue =
		getQueryValue(
			searchParams,
			"minPrice"
		)

	const maxPriceValue =
		getQueryValue(
			searchParams,
			"maxPrice"
		)

	const minDiscountValue =
		getQueryValue(
			searchParams,
			"minDiscount"
		)

	const maxDiscountValue =
		getQueryValue(
			searchParams,
			"maxDiscount"
		)

	const minRatingValue =
		getQueryValue(
			searchParams,
			"minRating"
		)

	const maxRatingValue =
		getQueryValue(
			searchParams,
			"maxRating"
		)

	const minRatingCountValue =
		getQueryValue(
			searchParams,
			"minRatingCount"
		)

	const maxRatingCountValue =
		getQueryValue(
			searchParams,
			"maxRatingCount"
		)

	const minStockValue =
		getQueryValue(
			searchParams,
			"minStock"
		)

	const maxStockValue =
		getQueryValue(
			searchParams,
			"maxStock"
		)

	const sortByValue =
		getQueryValue(
			searchParams,
			"sortBy"
		)

	const sortDirectionValue =
		getQueryValue(
			searchParams,
			"sortDirection"
		)

	const inStockValue =
		getQueryValue(
			searchParams,
			"inStock"
		) === "true"

	const featuredValue =
		getQueryValue(
			searchParams,
			"featured"
		) === "true"



	const resetFilters = () => {
		router.push(pathname)
	}

	/* ---------------------------------------------------------------------- */
	/* Render                                                                   */
	/* ---------------------------------------------------------------------- */


	return (
		<CardContent className="max-w-300 w-full min-w-0 space-y-4 overflow-hidden pl-0">

			{/* Reset */}

			<Button
				type="button"
				variant="outline"
				className="w-full min-w-0"
				onClick={resetFilters}
			>
				<RotateCcw className="size-4 shrink-0" />
				ریست همه فیلترها
			</Button>


			{/* Category */}

			<div className="w-full min-w-0 max-w-full ">
				<FilterAutocomplete
					id="product-sidebar-category"
					label="دسته‌بندی"
					placeholder="مثلاً mobile"
					icon={
						<Folder className="size-3.5 text-muted-foreground" />
					}
					options={categories}
					value={categoryInput}
					onChange={(value) => {
						setCategoryInput(value)

						if (!value.trim()) {
							updateQuery(
								"categories",
								""
							)
						}
					}}
					onSelect={(category) => {
						setCategoryInput(
							category.slug
						)

						updateQuery(
							"categories",
							category.slug
						)
					}}
				/>
			</div>


			{/* Brand */}

			<div className="w-full min-w-0 max-w-full">
				<FilterAutocomplete
					id="product-sidebar-brand"
					label="برند"
					placeholder="مثلاً Apple"
					icon={
						<Tag className="size-3.5 text-muted-foreground" />
					}
					options={brands}
					value={brandInput}
					onChange={(value) => {
						setBrandInput(value)

						if (!value.trim()) {
							updateQuery(
								"brands",
								""
							)
						}
					}}
					onSelect={(brand) => {
						setBrandInput(
							brand.name
						)

						updateQuery(
							"brands",
							brand.name
						)
					}}
				/>
			</div>


			{/* Discount */}

			<div className="w-full min-w-0 max-w-full space-y-1.5">

				<div className="flex items-center gap-1.5">
					<Percent className="size-3.5 shrink-0 text-muted-foreground" />

					<Label className="text-xs">
						تخفیف
					</Label>
				</div>

				<div className="flex w-full min-w-0 max-w-full gap-2">

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						max={100}
						value={minDiscountValue}
						placeholder="حداقل"
						onChange={(event) =>
							updateQuery(
								"minDiscount",
								event.target.value
							)
						}
					/>

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						max={100}
						value={maxDiscountValue}
						placeholder="حداکثر"
						onChange={(event) =>
							updateQuery(
								"maxDiscount",
								event.target.value
							)
						}
					/>

				</div>
			</div>


			{/* Rating */}

			<div className="w-full min-w-0 max-w-full space-y-1.5">

				<div className="flex items-center gap-1.5">
					<Star className="size-3.5 shrink-0 text-muted-foreground" />

					<Label className="text-xs">
						امتیاز
					</Label>
				</div>

				<div className="flex w-full min-w-0 max-w-full gap-2">

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						max={5}
						step="0.1"
						value={minRatingValue}
						placeholder="حداقل"
						onChange={(event) =>
							updateQuery(
								"minRating",
								event.target.value
							)
						}
					/>

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						max={5}
						step="0.1"
						value={maxRatingValue}
						placeholder="حداکثر"
						onChange={(event) =>
							updateQuery(
								"maxRating",
								event.target.value
							)
						}
					/>

				</div>
			</div>


			{/* Rating Count */}

			<div className="w-full min-w-0 max-w-full space-y-1.5">

				<div className="flex items-center gap-1.5">
					<MessageCircle className="size-3.5 shrink-0 text-muted-foreground" />

					<Label className="text-xs">
						تعداد رأی
					</Label>
				</div>

				<div className="flex w-full min-w-0 max-w-full gap-2">

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						value={minRatingCountValue}
						placeholder="حداقل"
						onChange={(event) =>
							updateQuery(
								"minRatingCount",
								event.target.value
							)
						}
					/>

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						value={maxRatingCountValue}
						placeholder="حداکثر"
						onChange={(event) =>
							updateQuery(
								"maxRatingCount",
								event.target.value
							)
						}
					/>

				</div>
			</div>


			{/* Stock */}

			<div className="w-full min-w-0 max-w-full space-y-1.5">

				<div className="flex items-center gap-1.5">
					<Package className="size-3.5 shrink-0 text-muted-foreground" />

					<Label className="text-xs">
						موجودی
					</Label>
				</div>

				<div className="flex w-full min-w-0 max-w-full gap-2">

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						value={minStockValue}
						placeholder="حداقل"
						onChange={(event) =>
							updateQuery(
								"minStock",
								event.target.value
							)
						}
					/>

					<Input
						className="min-w-0 flex-1"
						type="number"
						min={0}
						value={maxStockValue}
						placeholder="حداکثر"
						onChange={(event) =>
							updateQuery(
								"maxStock",
								event.target.value
							)
						}
					/>

				</div>
			</div>


			{/* Checkboxes */}

			<div className="w-full min-w-0 max-w-full space-y-2 pt-1">

				<label className="flex w-full min-w-0 cursor-pointer items-center gap-2">
					<Checkbox
						id="product-sidebar-in-stock"
						checked={inStockValue}
						onChange={(event) =>
							updateCheckbox(
								"inStock",
								event.target.checked
							)
						}
					/>

					<span className="min-w-0 truncate text-sm">
						فقط محصولات موجود
					</span>
				</label>


				<label className="flex w-full min-w-0 cursor-pointer items-center gap-2">
					<Checkbox
						id="product-sidebar-featured"
						checked={featuredValue}
						onChange={(event) =>
							updateCheckbox(
								"featured",
								event.target.checked
							)
						}
					/>

					<span className="min-w-0 truncate text-sm">
						فقط محصولات ویژه
					</span>
				</label>


				<label className="flex w-full min-w-0 cursor-pointer items-center gap-2">
					<Checkbox
						id="product-sidebar-infinite-scroll"
						checked={infiniteScroll}
						onChange={(event) =>
							onInfiniteScrollChange?.(
								event.target.checked
							)
						}
					/>

					<span className="min-w-0 truncate text-sm">
						اسکرول بی‌نهایت
					</span>
				</label>

			</div>


			{/* Sorting */}

			<div className="w-full min-w-0 max-w-full space-y-1.5 pt-1">

				<div className="flex items-center gap-1.5">
					<ArrowDownUp className="size-3.5 shrink-0 text-muted-foreground" />

					<Label className="text-xs">
						مرتب‌سازی
					</Label>
				</div>


				<Select
					className="w-full min-w-0 max-w-full"
					value={
						sortByValue ||
						"createdAt"
					}
					onChange={(event) =>
						updateQuery(
							"sortBy",
							event.target.value
						)
					}
				>
					<option value="createdAt">
						جدیدترین
					</option>

					<option value="updatedAt">
						آخرین بروزرسانی
					</option>

					<option value="publishedAt">
						آخرین انتشار
					</option>

					<option value="price">
						قیمت
					</option>

					<option value="rating">
						امتیاز
					</option>

					<option value="ratingCount">
						تعداد رأی
					</option>

					<option value="name">
						نام
					</option>
				</Select>


				<Select
					className="w-full min-w-0 max-w-full"
					value={
						sortDirectionValue ||
						"desc"
					}
					onChange={(event) =>
						updateQuery(
							"sortDirection",
							event.target.value
						)
					}
				>
					<option value="desc">
						نزولی
					</option>

					<option value="asc">
						صعودی
					</option>
				</Select>

			</div>

		</CardContent>
	)

}