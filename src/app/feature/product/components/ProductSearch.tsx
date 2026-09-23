"use client"

import {
	useEffect,
	useState,
} from "react"

import {
	usePathname,
	useRouter,
	useSearchParams,
} from "next/navigation"

import {
	Input,
} from "@/components/ui"

const SEARCH_DEBOUNCE = 400

export default function ProductSearch() {
	const router = useRouter()
	const pathname = usePathname()
	const searchParams = useSearchParams()

	const urlSearch =
		searchParams.get("search") ?? ""

	const [value, setValue] =
		useState(urlSearch)

	useEffect(() => {
		setValue(urlSearch)
	}, [urlSearch])

	useEffect(() => {
		const normalizedSearch =
			value.trim()

		if (
			normalizedSearch ===
			urlSearch.trim()
		) {
			return
		}

		const timer =
			window.setTimeout(() => {
				const params =
					new URLSearchParams(
						searchParams.toString()
					)

				if (normalizedSearch) {
					params.set(
						"search",
						normalizedSearch
					)
				} else {
					params.delete("search")
				}

				params.delete("offset")

				const query =
					params.toString()

				router.replace(
					query
						? `${pathname}?${query}`
						: pathname,
					{
						scroll: false,
					}
				)
			}, SEARCH_DEBOUNCE)

		return () => {
			window.clearTimeout(timer)
		}
	}, [
		value,
		urlSearch,
		searchParams,
		pathname,
		router,
	])

	return (
		<div className="relative w-full min-w-0">
			<Input
				type="search"
				value={value}
				placeholder="جستجوی هوشمند ..."
				onChange={(event) =>
					setValue(
						event.target.value
					)
				}
				className="h-12 w-full rounded-xl border-border/70 bg-background/95 shadow-sm transition focus-visible:shadow-md "
			/>
		</div>
	)
}