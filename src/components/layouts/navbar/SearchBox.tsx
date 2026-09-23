"use client"

import { useState } from "react"
import { Search, X } from "lucide-react"

import { Button, Input } from "@/components/ui"
import { cn } from "@/lib/utils"

interface SearchBoxProps {
	mobile?: boolean
}

export default function SearchBox({ mobile = false }: SearchBoxProps) {

	const [query, setQuery] = useState("")

	function clearSearch() {
		setQuery("")
	}

	return (
		<div className={cn(
			"relative w-full",
			mobile ? "block" : "hidden max-w-md lg:block"
		)}>
			<Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

			<Input
				type="search"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder="جستجوی محصولات..."
				className="pr-10 pl-0"
			/>


		</div>
	)
}