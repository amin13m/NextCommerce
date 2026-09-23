"use client"

import {
	useEffect,
	useRef,
} from "react"

import {
	Button,
	Spinner,
} from "@/components/ui"


interface ProductLoadMoreProps {
	hasMore: boolean
	loading: boolean
	infiniteScroll: boolean
	onLoadMore: () => void
}


export default function ProductLoadMore({
	hasMore,
	loading,
	infiniteScroll,
	onLoadMore,
}: ProductLoadMoreProps) {
	const triggerRef =
		useRef<HTMLDivElement | null>(null)


	useEffect(() => {
		if (!infiniteScroll) return

		const element =
			triggerRef.current

		if (!element) return

		const observer =
			new IntersectionObserver(
				(entries) => {
					if (
						entries[0]?.isIntersecting &&
						hasMore &&
						!loading
					) {
						onLoadMore()
					}
				},
				{
					rootMargin: "600px",
				}
			)

		observer.observe(element)

		return () =>
			observer.disconnect()
	}, [
		infiniteScroll,
		hasMore,
		loading,
		onLoadMore,
	])


	if (!hasMore) {
		return (
			<div
				ref={triggerRef}
				className="py-10 text-center text-sm text-muted-foreground"
			>
				همه محصولات نمایش داده شدند.
			</div>
		)
	}


	return (
		<div
			ref={triggerRef}
			className="flex min-h-28 items-center justify-center py-8"
		>

			{infiniteScroll ? (
				<div className="flex items-center gap-3 text-sm text-muted-foreground">

					{loading && (
						<Spinner className="size-4" />
					)}

					<span>
						{loading
							? "در حال بارگذاری..."
							: "محصولات بیشتر با اسکرول بارگذاری می‌شوند"}
					</span>

				</div>
			) : (
				<Button
					type="button"
					variant="outline"
					loading={loading}
					disabled={loading}
					onClick={onLoadMore}
				>
					نمایش محصولات بیشتر
				</Button>
			)}

		</div>
	)
}