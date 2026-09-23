"use client"

import Image from "next/image"
import Link from "next/link"
import { Heart, ShoppingCart, Star } from "lucide-react"
import { useState } from "react"

import { Badge, Button, Card } from "@/components/ui"

import type { ProductCardData } from "../types"
import { formatPrice, getFinalPrice } from "../utils"

interface ProductCardProps {
  product: ProductCardData
  fallbackImage?: string
}

export default function ProductCard({
  product,
  fallbackImage = "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg",
}: ProductCardProps) {
  const [imageError, setImageError] = useState(false)

  const discount = product.discount ?? 0

  const finalPrice = getFinalPrice(
    product.price,
    discount
  )

  const primaryImage =
    product.media.find((image) => image.isPrimary) ??
    product.media[0]

  const imageUrl =
    !imageError && primaryImage?.url
      ? primaryImage.url
      : fallbackImage

  return (
    <Card className="group h-full overflow-hidden border-border/70 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">

      {/* =====================================
          IMAGE
      ====================================== */}

      <div className="relative aspect-square overflow-hidden bg-muted">

        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={product.name}
            fill
            sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            تصویر محصول
          </div>
        )}

        {/* =================================
            IMAGE ACTIONS
        ================================== */}

        <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="!h-9 !w-9 !min-h-0 !min-w-0 shrink-0 rounded-full bg-background/90 !p-0 shadow-sm backdrop-blur sm:!h-10 sm:!w-10"
            aria-label="افزودن به علاقه‌مندی‌ها"
          >
            <Heart className="!h-2.5 !w-2.5 sm:!h-4 sm:!w-4" />
          </Button>

          {discount > 0 && (
            <Badge
              variant="destructive"
              className="shrink-0 whitespace-nowrap px-2 py-1 text-[10px] sm:px-3 sm:text-xs"
            >
              {discount}% تخفیف
            </Badge>
          )}
        </div>

        {/* =================================
            BRAND + RATING
        ================================== */}

        <div className="absolute inset-x-2 bottom-2 flex items-end justify-between gap-2 sm:inset-x-3 sm:bottom-3">

          {/* RATING */}

          <div className="flex shrink-0 items-center gap-1 rounded-full border border-yellow-300/30 bg-yellow-500/10 px-2 py-1 text-yellow-600 shadow-sm backdrop-blur-md dark:text-yellow-400">
            <Star className="h-3 w-3 fill-current" />

            <span className="text-[10px] font-semibold sm:text-xs">
              {(product.rating / 10).toFixed(1)}
            </span>

            {product.ratingCount > 0 && (
              <span className="text-[9px] opacity-70 sm:text-[10px]">
                ({product.ratingCount})
              </span>
            )}
          </div>

          {/* BRAND */}

          {product.brand && (
            <div className="min-w-0 max-w-[55%] rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 shadow-sm backdrop-blur-md">
              <p className="truncate text-[10px] font-medium text-emerald-700 dark:text-emerald-400 sm:text-xs">
                {product.brand}
              </p>
            </div>
          )}

        </div>

      </div>


      {/* =====================================
          CONTENT
      ====================================== */}

      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">

        <div className="space-y-1.5">

          {/* TITLE */}

          <Link
            href={`/products/${product.slug}`}
            className="block"
          >
            <h3 className=" line-clamp-2 min-h-10 px-1 text-sm font-semibold leading-5 transition-colors group-hover:text-primary sm:min-h-10 sm:text-base">
              {product.name}
            </h3>
          </Link>


          {/* DESCRIPTION */}

          {product.shortDescription && (
            <div className="relative overflow-hidden">
              <p className=" whitespace-nowrap px-1 text-[11px] leading-5 text-muted-foreground sm:text-xs">
                {product.shortDescription}
              </p>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-background to-transparent"
              />
            </div>
          )}

        </div>


        {/* =====================================
            PRICE + CART
        ====================================== */}

        <div className="mt-3">

          {/* PRICE */}

          <div className="min-w-0">
            <p className="whitespace-nowrap text-sm font-bold sm:text-lg">
              {formatPrice(finalPrice)}

              <span className="mr-1 text-[10px] font-normal text-muted-foreground sm:text-xs">
                تومان
              </span>
            </p>

            {discount > 0 ? (
              <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted-foreground line-through sm:text-xs">
                {formatPrice(product.price)} تومان
              </p>
            ):
            (<p className="mt-0.5 whitespace-nowrap text-[11px] text-muted-foreground line-through sm:text-xs">
                  <br />
              </p>)}

          </div>


          {/* CART */}

          <Button
            type="button"
            size="icon"
            className="mt-2 h-9 w-full rounded-lg sm:h-9 sm:w-9 sm:float-left sm:mt-[-34px]"
            aria-label="افزودن به سبد خرید"
          >
            <ShoppingCart className="h-4 w-4" />
          </Button>

        </div>

      </div>

    </Card>
  )
}