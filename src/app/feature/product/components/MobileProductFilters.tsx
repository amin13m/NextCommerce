"use client"

import {
	Filter,
	RotateCcw,
	Folder,
	Tag,
	Percent,
	Star,
	MessageCircle,
	Package,
	ArrowDownUp,
	ChevronDown,
} from "lucide-react"

import {
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react"

import {
	Button,
	Checkbox,
	Input,
	Label,
	Select,
	FilterAutocomplete,
} from "@/components/ui"

import {
	usePathname,
	useRouter,
	useSearchParams,
} from "next/navigation"
import { cn } from "@/lib/utils"


interface MobileProductFiltersProps {
	brands?: {
		name: string
		slug: string
		productCount: number
	}[]

	categories?: {
		name: string
		slug: string
	}[]

	infiniteScroll?: boolean

	onInfiniteScrollChange?: (
		value: boolean
	) => void
}


/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getQueryValue(
	searchParams: URLSearchParams,
	key: string
) {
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


/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function MobileProductFilters({
	brands = [],
	categories = [],
	infiniteScroll = false,
	onInfiniteScrollChange,
}: MobileProductFiltersProps) {

	const router = useRouter()
	const pathname = usePathname()
	const searchParams = useSearchParams()

	const [open, setOpen] = useState(false)

	/* ---------------------------------------------------------------------- */
	/* Inputs                                                                  */
	/* ---------------------------------------------------------------------- */

	const [brandInput, setBrandInput] = useState(
		getQueryValue(searchParams, "brands")
	)

	const [categoryInput, setCategoryInput] = useState(
		getQueryValue(searchParams, "categories")
	)

	useEffect(() => {
		setBrandInput(
			getQueryValue(searchParams, "brands")
		)

		setCategoryInput(
			getQueryValue(searchParams, "categories")
		)
	}, [searchParams])


	/* ---------------------------------------------------------------------- */
	/* Values                                                                  */
	/* ---------------------------------------------------------------------- */

	const minDiscount =
		getQueryValue(searchParams, "minDiscount")

	const maxDiscount =
		getQueryValue(searchParams, "maxDiscount")

	const minRating =
		getQueryValue(searchParams, "minRating")

	const maxRating =
		getQueryValue(searchParams, "maxRating")

	const minRatingCount =
		getQueryValue(searchParams, "minRatingCount")

	const maxRatingCount =
		getQueryValue(searchParams, "maxRatingCount")

	const minStock =
		getQueryValue(searchParams, "minStock")

	const maxStock =
		getQueryValue(searchParams, "maxStock")

	const sortBy =
		getQueryValue(searchParams, "sortBy")

	const sortDirection =
		getQueryValue(searchParams, "sortDirection")


	/* ---------------------------------------------------------------------- */
	/* Active filters                                                          */
	/* ---------------------------------------------------------------------- */

	const activeFilterCount = useMemo(() => {

		let count = 0

		const keys = [
			"brands",
			"brand",
			"categories",
			"category",
			"minDiscount",
			"maxDiscount",
			"minRating",
			"maxRating",
			"minRatingCount",
			"maxRatingCount",
			"minStock",
			"maxStock",
			"inStock",
			"featured",
			"sortBy",
			"sortDirection",
		]

		keys.forEach((key) => {
			if (searchParams.get(key)) {
				count++
			}
		})

		return count

	}, [searchParams])


	/* ---------------------------------------------------------------------- */
	/* Query                                                                   */
	/* ---------------------------------------------------------------------- */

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

		const trimmed =
			value?.trim() ?? ""

		if (trimmed) {
			params.set(key, trimmed)
		} else {
			params.delete(key)
		}

		const query = params.toString()

		router.replace(
			query
				? `${pathname}?${query}`
				: pathname
		)
	}


	function updateCheckbox(
		key: string,
		checked: boolean
	) {
		updateQuery(
			key,
			checked ? "true" : undefined
		)
	}


	function resetFilters() {
		router.replace(pathname)
		setOpen(false)
    }

    const filterRef = useRef<HTMLDivElement>(null)

useEffect(() => {
	if (!open) return

	function handlePointerDown(event: PointerEvent) {
		const target = event.target as Node

		if (
			filterRef.current &&
			!filterRef.current.contains(target)
		) {
			setOpen(false)
		}
	}

	document.addEventListener(
		"pointerdown",
		handlePointerDown
	)

	return () => {
		document.removeEventListener(
			"pointerdown",
			handlePointerDown
		)
	}
}, [open])


	/* ---------------------------------------------------------------------- */
	/* Render                                                                  */
	/* ---------------------------------------------------------------------- */

	return (
		<div
	ref={filterRef}
	className="relative flex items-stretch"
>
	{/* Button */}

	<button
		type="button"
		onClick={() => setOpen((value) => !value)}
		aria-expanded={open}
		aria-label="فیلتر محصولات"
		className={cn(
			"relative flex h-12 w-12 shrink-0",
			"items-center justify-center",
			"rounded-xl",
			"border border-border",
			"bg-background/95",
			"backdrop-blur-sm",
			"shadow-sm",
			"transition-all duration-200",
			"hover:bg-muted",
			"active:scale-[0.97]",
			open && "bg-muted"
		)}
	>
		<Filter
			className={cn(
				"size-4 transition-transform duration-200",
				open && "rotate-90"
			)}
		/>

		{activeFilterCount > 0 && (
			<span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
				{activeFilterCount}
			</span>
		)}
	</button>

	{/* Dropdown */}

	<div
		className={cn(
			"absolute left-0 top-full z-50 mt-2",
			"w-[min(340px,calc(100vw-24px))]",
			"origin-top-left",
			"transition-all duration-200",
			open
				? "visible translate-y-0 scale-100 opacity-100"
				: "invisible -translate-y-2 scale-95 opacity-0 pointer-events-none"
		)}
	>



			

				

			


			{/* Dropdown */}

			<div
				className={`
					absolute
					left-0
					top-full
					z-50
					mt-2
					w-[min(340px,calc(100vw-24px))]
					h-[max(calc(100vw-50px))]
					origin-top-left
					rounded-2xl
					border
					border-border/70
					bg-background/95
					p-3
					shadow-xl
					backdrop-blur-xl
					transition-all
					duration-200
					${
						open
							? "visible translate-y-0 scale-100 opacity-100"
							: "pointer-events-none invisible -translate-y-2 scale-95 opacity-0"
					}
				`}
			>

				{/* Header */}

				<div className="mb-3 flex items-center justify-between">

					<div className="flex items-center gap-2">

						<div className="
							flex
							size-8
							items-center
							justify-center
							rounded-lg
							bg-primary/10
							text-primary
						">
							<Filter className="size-4" />
						</div>

						<div>
							<p className="text-sm font-semibold">
								فیلتر محصولات
							</p>

							{activeFilterCount > 0 && (
								<p className="text-[10px] text-muted-foreground">
									{activeFilterCount} فیلتر فعال
								</p>
							)}
						</div>

					</div>


					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="h-8 gap-1.5 px-2 text-xs"
						onClick={resetFilters}
					>
						<RotateCcw className="size-3.5" />
						ریست
					</Button>

				</div>


				{/* Filters */}

				<div className="max-h-[65vh] space-y-3 overflow-y-auto overscroll-contain pr-0.5 scrollbar-hidden">


					{/* Category */}

					<FilterAutocomplete
						id="mobile-product-category"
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


					{/* Brand */}

					<FilterAutocomplete
						id="mobile-product-brand"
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


					{/* Discount */}

					<div className="space-y-1.5">

						<div className="flex items-center gap-1.5">
							<Percent className="size-3.5 text-muted-foreground" />

							<Label className="text-xs">
								تخفیف
							</Label>
						</div>

						<div className="grid grid-cols-2 gap-2">

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								max={100}
								value={minDiscount}
								placeholder="حداقل"
								onChange={(event) =>
									updateQuery(
										"minDiscount",
										event.target.value
									)
								}
							/>

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								max={100}
								value={maxDiscount}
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

					<div className="space-y-1.5">

						<div className="flex items-center gap-1.5">
							<Star className="size-3.5 text-muted-foreground" />

							<Label className="text-xs">
								امتیاز
							</Label>
						</div>

						<div className="grid grid-cols-2 gap-2">

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								max={5}
								step="0.1"
								value={minRating}
								placeholder="حداقل"
								onChange={(event) =>
									updateQuery(
										"minRating",
										event.target.value
									)
								}
							/>

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								max={5}
								step="0.1"
								value={maxRating}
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

					<div className="space-y-1.5">

						<div className="flex items-center gap-1.5">
							<MessageCircle className="size-3.5 text-muted-foreground" />

							<Label className="text-xs">
								تعداد رأی
							</Label>
						</div>

						<div className="grid grid-cols-2 gap-2">

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								value={minRatingCount}
								placeholder="حداقل"
								onChange={(event) =>
									updateQuery(
										"minRatingCount",
										event.target.value
									)
								}
							/>

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								value={maxRatingCount}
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

					<div className="space-y-1.5">

						<div className="flex items-center gap-1.5">
							<Package className="size-3.5 text-muted-foreground" />

							<Label className="text-xs">
								موجودی
							</Label>
						</div>

						<div className="grid grid-cols-2 gap-2">

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								value={minStock}
								placeholder="حداقل"
								onChange={(event) =>
									updateQuery(
										"minStock",
										event.target.value
									)
								}
							/>

							<Input
								className="w-full min-w-0"
								type="number"
								min={0}
								value={maxStock}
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

					<div className="
						space-y-2
						rounded-xl
						border
						border-border/50
						bg-muted/20
						p-2.5
					">

						<label className="flex cursor-pointer items-center gap-2">
							<Checkbox
								checked={
									searchParams.get("inStock") === "true"
								}
								onChange={(event) =>
									updateCheckbox(
										"inStock",
										event.target.checked
									)
								}
							/>

							<span className="text-xs">
								فقط محصولات موجود
							</span>
						</label>


						<label className="flex cursor-pointer items-center gap-2">
							<Checkbox
								checked={
									searchParams.get("featured") === "true"
								}
								onChange={(event) =>
									updateCheckbox(
										"featured",
										event.target.checked
									)
								}
							/>

							<span className="text-xs">
								فقط محصولات ویژه
							</span>
						</label>


						<label className="flex cursor-pointer items-center gap-2">
							<Checkbox
								checked={infiniteScroll}
								onChange={(event) =>
									onInfiniteScrollChange?.(
										event.target.checked
									)
								}
							/>

							<span className="text-xs">
								اسکرول بی‌نهایت
							</span>
						</label>

					</div>


					{/* Sorting */}

					<div className="space-y-2">

						<div className="flex items-center gap-1.5">
							<ArrowDownUp className="size-3.5 text-muted-foreground" />

							<Label className="text-xs">
								مرتب‌سازی
							</Label>
						</div>

						<Select
							className="w-full"
							value={sortBy || "createdAt"}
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
							className="w-full"
							value={sortDirection || "desc"}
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

				</div>

			</div>
	
	</div>
</div>
	)
}