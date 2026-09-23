import type { ProductCardData } from "../types"

import ProductCard from "./ProductCard"

import {
	Card,
	CardContent,
} from "@/components/ui"


interface ProductGridProps {
	products: ProductCardData[]
}


export default function ProductGrid({
	products,
}: ProductGridProps) {
	if (!products.length) {
		return (
			<Card>
				<CardContent className="flex min-h-72 items-center justify-center text-center">
					<div>
						<h2 className="text-lg font-semibold">
							محصولی پیدا نشد
						</h2>

						<p className="mt-2 text-sm text-muted-foreground">
							فیلترها یا عبارت جستجو را تغییر دهید.
						</p>
					</div>
				</CardContent>
			</Card>
		)
	}


	return (
		<div className="grid w-full min-w-0 grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-3">
			{products.map((product) => (
				<ProductCard
					key={product.id}
					product={product}
				/>
			))}
		</div>
	)
}