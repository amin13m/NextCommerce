"use client"

import { Search, X } from "lucide-react"
import { useRef } from "react"

import { quickSearchStorefront } from "@/app/feature/product/actions/quick-search"
import QuickSearchPanel from "@/components/search/QuickSearchPanel"
import { useQuickSearch } from "@/components/search/useQuickSearch"
import { Input } from "@/components/ui"
import { cn } from "@/lib/utils"

interface SearchBoxProps {
	mobile?: boolean
}

export default function SearchBox({ mobile = false }: SearchBoxProps) {
	const containerRef = useRef<HTMLDivElement>(null)
	const search = useQuickSearch(
		quickSearchStorefront,
		"/products?search=",
		containerRef
	)

	return (
		<div
			ref={containerRef}
			className={cn(
				"relative w-full",
				mobile ? "block" : "hidden max-w-md lg:block"
			)}
		>
			<Search className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

			<Input
				type="search"
				value={search.query}
				onChange={(event) => search.setQuery(event.target.value)}
				onFocus={search.openPanel}
				onKeyDown={search.handleKeyDown}
				role="combobox"
				aria-expanded={search.open}
				aria-controls="store-quick-search"
				autoComplete="off"
				placeholder="جستجوی محصولات..."
				className="pl-3 pr-8"
			/>

			{search.query.length > 0 && (
				<button
					type="button"
					aria-label="پاک کردن جستجو"
					onClick={() => search.setQuery("")}
					className="absolute left-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
				>
					<X className="h-3.5 w-3.5" />
				</button>
			)}

			<QuickSearchPanel
				id="store-quick-search"
				open={search.open}
				query={search.query}
				status={search.status}
				items={search.items}
				activeIndex={search.activeIndex}
				allHref={search.allHref}
				allLabel="مشاهده همه نتایج"
				className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-[80]"
				onHover={search.setActiveIndex}
				onSelect={() => search.closePanel()}
			/>
		</div>
	)
}