import Link from "next/link"
import { Heart } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import ProductCard from "@/app/feature/product/components/ProductCard"
import type { ProductCardData } from "@/app/feature/product/types"
import { getWishlist } from "@/app/feature/wishlist/service"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent } from "@/components/ui"

export const dynamic = "force-dynamic"

export default async function WishlistPage() {
  const user = await requireUser("/wishlist")
  const items = await getWishlist(user.id)

  const products: ProductCardData[] = items
    .filter((item) => !item.isDeleted && item.status === "active")
    .map((item) => ({
      id: item.productId,
      name: item.name,
      slug: item.slug,
      brand: item.brand,
      price: item.price,
      discount: item.discount,
      rating: item.rating,
      ratingCount: item.ratingCount,
      isFeatured: false,
      media: item.media,
      shortDescription: item.shortDescription,
    }))

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">علاقه‌مندی‌ها</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              محصولاتی که برای خرید بعدی نشان کرده‌اید.
            </p>
          </div>

          {products.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {products.length.toLocaleString("fa-IR")} محصول
            </span>
          )}
        </div>

        {products.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Heart className="h-7 w-7" />
              </span>

              <div>
                <h2 className="text-lg font-bold">
                  هنوز محصولی را نشان نکرده‌اید
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  با زدن آیکن قلب روی محصولات، آن‌ها را اینجا نگه دارید.
                </p>
              </div>

              <Button asChild>
                <Link href="/products">مشاهده محصولات</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </Container>
    </main>
  )
}
