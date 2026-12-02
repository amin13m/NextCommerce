import Link from "next/link"
import { ArrowLeft, ChevronDown } from "lucide-react"

import { getCategoriesService } from "@/app/feature/category/service"
import { getPopularBrands } from "@/app/feature/product/service"

export default async function ProductsDropdown(){

	const [categories,brands]=await Promise.all([
		getCategoriesService(),
		getPopularBrands()
	])

	return(
		<div className="group relative">

			<button
				type="button"
				className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
			>

				<span>
					محصولات
				</span>

				<ChevronDown className="h-4 w-4 transition-transform duration-200 group-hover:rotate-180"/>

			</button>

			<div className="invisible absolute right-0 top-full z-[99] w-[760px] translate-y-2 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">

				<div className="mt-3 rounded-3xl border border-border bg-card p-6 shadow-xl">

					<div className="mb-6 flex items-center justify-between">

						<div>

							<h3 className="text-lg font-semibold">
								محصولات
							</h3>

							<p className="mt-1 text-sm text-muted-foreground">
								بر اساس برند یا دسته‌بندی جستجو کنید
							</p>

						</div>

						<Link
							href="/products"
							className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
						>

							مشاهده همه محصولات

							<ArrowLeft className="h-4 w-4"/>

						</Link>

					</div>

					<div className="grid grid-cols-[1fr_1.3fr] gap-8">

						<div>

							<h4 className="mb-3 text-sm font-semibold">
								برندهای محبوب
							</h4>

							<div className="grid grid-cols-2 gap-2">

								{brands.slice(0,10).map((brand)=>(
									<Link
										key={brand.slug}
										href={`/products?brand=${brand.slug}`}
										className="rounded-xl px-3 py-2 transition-colors hover:bg-muted"
									>

										<p className="text-sm font-medium">
											{brand.name}
										</p>

										<p className="text-xs text-muted-foreground">
											{brand.productCount} محصول
										</p>

									</Link>
								))}

							</div>

						</div>

						<div>

							<h4 className="mb-3 text-sm font-semibold">
								دسته‌بندی‌های اصلی
							</h4>

							<div className="grid grid-cols-2 gap-2">

								{categories.slice(0,8).map((category)=>(
									<Link
										key={category.id}
										href={`/products?category=${category.slug}`}
										className="rounded-xl border border-border/60 p-3 transition-colors hover:bg-muted"
									>

										<p className="font-medium">
											{category.name}
										</p>

										{typeof category.productCount==="number" && (
											<p className="mt-1 text-xs text-muted-foreground">
												{category.productCount} محصول
											</p>
										)}

									</Link>
								))}

							</div>

						</div>

					</div>

					<div className="mt-6 flex items-center justify-between border-t border-border pt-4">

						<Link
							href="/brands"
							className="text-sm text-muted-foreground hover:text-foreground"
						>
							همه برندها
						</Link>

						<Link
							href="/categories"
							className="text-sm text-muted-foreground hover:text-foreground"
						>
							همه دسته‌بندی‌ها
						</Link>

					</div>

				</div>

			</div>

		</div>
	)
}