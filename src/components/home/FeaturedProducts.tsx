
import Link from "next/link"

import { Button } from "@/components/ui"

import ProductCard from "@/app/feature/product/components/ProductCard"
import type { ProductCardData } from "@/app/feature/product/types"


interface FeaturedProductsProps {
  products: ProductCardData[]
  fallbackImage?: string
}



export default function FeaturedProducts({
  products,
  fallbackImage = "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg",
}: FeaturedProductsProps) {

  if (products.length === 0) {
    return null
  }

  return (
    <section className="py-2 sm:py-3 lg:py-4">

      {/* =====================================
          HEADER
      ====================================== */}

      <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">

        <div className="min-w-0">

          <p className="mb-1.5 text-sm font-medium text-primary">
            پیشنهاد ویژه
          </p>

          <h2 className="text-xl font-bold sm:text-2xl">
            محصولات منتخب
          </h2>

          <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
            محصولاتی که ارزش بیشتری برای خرید دارند.
          </p>

        </div>


        <Button
          variant="ghost"
          size="sm"
          className="hidden shrink-0 sm:inline-flex"
          asChild
        >
          <Link href="/products?featured=true">
            مشاهده همه
          </Link>
        </Button>

      </div>


      {/* =====================================
          PRODUCTS
      ====================================== */}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">

        {products.slice(0, 8).map((product) => (

          <ProductCard
            key={product.id}
            product={product}
            fallbackImage={fallbackImage}
          />

        ))}

      </div>


      {/* =====================================
          MOBILE
      ====================================== */}

      <Button
        variant="outline"
        className="mt-5 w-full sm:hidden"
        asChild
      >
        <Link href="/products?featured=true">
          مشاهده محصولات بیشتر
        </Link>
      </Button>

    </section>
  )
}

