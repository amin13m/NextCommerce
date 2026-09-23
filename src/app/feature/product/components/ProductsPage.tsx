"use client"

import {
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react"

import type {
	ProductCardData,
	ProductListResult,
	ProductQuery,
} from "../types"

import {
	loadMoreProducts,
} from "../actions/load-more-products"

import ProductGrid from "./ProductGrid"
import ProductFilterSidebar from "./ProductFilterSidebar"
import ProductLoadMore from "./ProductLoadMore"
import ProductSearch from "./ProductSearch"

import {
	ScrollToTop,
} from "@/components/ui/interactive"
import MobileProductFilters from "./MobileProductFilters"

interface ProductsPageProps {
	initialProducts: ProductListResult
	initialQuery: ProductQuery
	brands: {
		name: string
		slug: string
		productCount: number
	}[]
	categories: {
		name: string
		slug: string
	}[]
}

export default function ProductsPage({
	initialProducts,
	initialQuery,
	brands,
	categories,
}: ProductsPageProps) {
	const productsScrollRef =
		useRef<HTMLElement>(null)

	const [products, setProducts] =
		useState<ProductCardData[]>(
			initialProducts.items
		)

	const [total, setTotal] =
		useState(initialProducts.total)

	const [hasMore, setHasMore] =
		useState(initialProducts.hasMore)

	const [offset, setOffset] =
		useState(initialProducts.items.length)

	const [loading, setLoading] =
		useState(false)

	const [infiniteScroll, setInfiniteScroll] =
		useState(false)

	const loadMore = useCallback(
		async () => {
			if (loading || !hasMore) {
				return
			}

			setLoading(true)

			try {
				const result =
					await loadMoreProducts({
						...initialQuery,
						limit: 20,
						offset,
					})

				setProducts((current) => [
					...current,
					...result.items,
				])

				setTotal(result.total)
				setHasMore(result.hasMore)

				setOffset(
					(current) =>
						current + result.items.length
				)
			} catch (error) {
				console.error(
					"Failed to load products:",
					error
				)
			} finally {
				setLoading(false)
			}
		},
		[
			initialQuery,
			offset,
			loading,
			hasMore,
		]
	)

	useEffect(() => {
		setProducts(initialProducts.items)
		setTotal(initialProducts.total)
		setHasMore(initialProducts.hasMore)
		setOffset(initialProducts.items.length)
	}, [initialProducts])

	return (
		<main className="h-[calc(100dvh-74px)] w-full min-w-0 overflow-hidden">
			<div className="mx-auto h-full w-full max-w-[1440px]">
				<div className="grid h-full min-h-0 w-full min-w-0 grid-cols-1 gap-0 lg:grid-cols-[300px_minmax(0,1fr)]">

					{/* Sidebar */}

					<aside className="hidden min-h-0 min-w-0 w-[300px] shadow-[0_8px_24px_rgba(0,0,0,0.12)] lg:block z-[30] bg-background">
						<div className="h-full min-h-0 min-w-0 overflow-y-auto overscroll-contain scrollbar-hidden pl-0">
							<ProductFilterSidebar
								infiniteScroll={infiniteScroll}
								onInfiniteScrollChange={setInfiniteScroll}
								brands={brands}
								categories={categories}
							/>
						</div>
					</aside>


					{/* Products */}

					<section
						ref={productsScrollRef}
						data-products-scroll
						className="relative min-h-0 min-w-0 w-full overflow-y-auto overscroll-contain pr-0.5"
					>
						<ScrollToTop
							scrollRef={productsScrollRef}
						/>

						{/* Banner */}

						<div
							className="pointer-events-none absolute inset-x-0 top-0 h-40 sm:h-50 bg-[length:185%_auto] bg-left-top bg-no-repeat lg:bg-[length:80%_auto]"
							style={{
								backgroundImage:
									"url('/uploads/technology.jpg')",
								backgroundAttachment:
									"fixed",
							}}
						>
							<div className="absolute inset-x-0 bottom-0 h-[40px] sm:h-[60px] bg-gradient-to-t from-background/100 to-transparent" />
						</div>

						<br />

						{/* Products content */}

						<div className="relative z-10 min-h-full px-3 pt-0 sm:px-5 lg:px-6 xl:px-10">

							{/* Header + Search */}

							<div className="mb-5 flex items-center gap-3">

								<div className="inline-flex shrink-0 items-center rounded-2xl border border-white/50 bg-white/45 p-4 shadow-sm backdrop-blur-lg">
									<div className="min-w-0">
										<h1 className="text-2xl font-bold">
											محصولات
										</h1>

										<p className="mt-1 text-sm text-background">
											{total.toLocaleString(
												"fa-IR"
											)}{" "}
											محصول
										</p>
									</div>
								</div>

								{/* Search + Mobile Filter */}

{/* Search + Mobile Filter */}

<div className="relative min-w-0 flex-1">

	{/* Search */}

	<div className="min-w-0 w-full">
		<ProductSearch/>
	</div>

	{/* Mobile Filter */}

	<div className="absolute left-0 top-0 z-30 lg:hidden">
		<MobileProductFilters
			brands={brands}
			categories={categories}
			infiniteScroll={infiniteScroll}
			onInfiniteScrollChange={setInfiniteScroll}
		/>
	</div>

</div>
							</div>


							{/* Products */}

							<div className="mt-5">
								<ProductGrid
									products={products}
								/>
							</div>


							{/* Load More */}

							<ProductLoadMore
								hasMore={hasMore}
								loading={loading}
								infiniteScroll={
									infiniteScroll
								}
								onLoadMore={loadMore}
							/>

						</div>
					</section>
				</div>
			</div>


			{/* Bottom scroll hint */}

			<div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[20px] bg-gradient-to-t from-background via-background/60 to-transparent" />
		</main>
	)
}