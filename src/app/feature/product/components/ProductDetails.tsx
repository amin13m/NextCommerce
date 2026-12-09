"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import {
  Check,
  ChevronLeft,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Share2,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react"

import { Button, Card } from "@/components/ui"
import { formatJalali } from "@/lib/format"

import AddToCartButton from "@/app/feature/cart/components/AddToCartButton"
import WishlistButton from "@/app/feature/wishlist/components/WishlistButton"
import ProductReviewForm from "@/app/feature/review/components/ProductReviewForm"
import type {
  ProductReviewContext,
  ProductReviewDisplay,
} from "@/app/feature/review/types"
import ProductQuestionForm from "@/app/feature/question/components/ProductQuestionForm"
import type { ProductQuestionSection } from "@/app/feature/question/types"
import { formatPrice, getFinalPrice } from "../utils"
import type { ProductCardData, ProductDetailData } from "../types"
import type { RecommendedProductCard } from "@/app/feature/recommendation/repository"
import ProductCard from "./ProductCard"

interface ProductDetailsProps {
  product: ProductDetailData
  reviews?: ProductReviewDisplay[]
  reviewContext?: ProductReviewContext
  questionSection?: ProductQuestionSection
  recommendations?: RecommendedProductCard[]
  isAuthenticated?: boolean
}

const EMPTY_REVIEW_CONTEXT: ProductReviewContext = {
  review: null,
  eligibility: {
    eligible: false,
    reason: "not_authenticated",
    orderItemId: null,
  },
}

const EMPTY_QUESTION_SECTION: ProductQuestionSection = {
  questions: [],
  customerQuestions: [],
}

const QUESTION_STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار پاسخ",
  answered: "پاسخ داده شده",
  closed: "بسته شده",
}

const FALLBACK_IMAGE = "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg"

export default function ProductDetails({
  product,
  reviews = [],
  reviewContext = EMPTY_REVIEW_CONTEXT,
  questionSection = EMPTY_QUESTION_SECTION,
  recommendations = [],
  isAuthenticated = false,
}: ProductDetailsProps) {
  const images = useMemo(() => {
    const mediaImages = [...product.media]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => item.url)
      .filter((url): url is string => Boolean(url))

    return mediaImages.length > 0 ? mediaImages : [FALLBACK_IMAGE]
  }, [product.media])

  const [activeImage, setActiveImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [activeTab, setActiveTab] = useState("description")
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    product.variants[0]?.id ?? null
  )
  const [selectionKey, setSelectionKey] = useState(`${product.id}:initial`)

  const currentSelectionKey = `${product.id}:${selectedVariantId ?? "base"}`

  if (selectionKey !== currentSelectionKey) {
    setSelectionKey(currentSelectionKey)
    setActiveImage(0)
    setQuantity(1)
  }

  const selectedVariant = useMemo(
    () => product.variants.find((variant) => variant.id === selectedVariantId) ?? null,
    [product.variants, selectedVariantId]
  )

  const basePrice = selectedVariant?.price ?? product.price
  const finalPrice = getFinalPrice(basePrice, product.discount)
  const availableStock = selectedVariant?.stock ?? product.stock
  const inStock = availableStock > 0
  const ratingValue = product.rating / 10

  const specs = [
    ["برند", product.brand],
    ["مدل", product.name],
    ["شناسه محصول", product.sku],
    ["دسته‌بندی", product.categories.map((category) => category.name).join("، ")],
    ["موجودی", inStock ? `${availableStock.toLocaleString("fa-IR")} عدد` : "ناموجود"],
  ].filter(([, value]) => Boolean(value && String(value).trim()))

  const handleShare = async () => {
    if (typeof window === "undefined") return
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-background pb-20">
      <div className="mx-auto max-w-[1440px] px-3 py-6 sm:px-6 lg:px-10">
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
          <span>خانه</span>
          <ChevronLeft size={14} />
          <span>محصولات</span>
          <ChevronLeft size={14} />
          <span className="text-foreground">{product.name}</span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr_340px] lg:gap-8">
          <section className="min-w-0">
            <div className="relative aspect-square overflow-hidden rounded-3xl border bg-card">
              {product.discount > 0 && (
                <span className="absolute right-4 top-4 z-10 rounded-xl bg-destructive px-3 py-1.5 text-sm font-bold text-white">
                  {product.discount.toLocaleString("fa-IR")}٪ تخفیف
                </span>
              )}

              <Image
  src={images[Math.min(activeImage, images.length - 1)]}
  alt={product.name}
  fill
  priority
  sizes="(max-width: 1024px) 100vw, 40vw"
  className="object-cover transition duration-500 hover:scale-105"
/>
            </div>

            {images.length > 1 && (
              <div className="mt-4 grid grid-cols-4 gap-3">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-card transition ${
                      activeImage === index
                        ? "border-primary"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <Image
                      src={image}
                      alt={`${product.name} ${index + 1}`}
                      fill
                      sizes="100px"
                      className="object-contain p-2"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 space-y-5">
            <div>
              {product.brand && (
                <p className="mb-2 text-sm font-medium text-primary">{product.brand}</p>
              )}

              <h1 className="text-2xl font-bold leading-relaxed sm:text-3xl">{product.name}</h1>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 text-amber-500">
                  <Star size={17} fill="currentColor" />
                  <span className="font-bold">{ratingValue.toFixed(1)}</span>
                </div>

                <span className="text-sm text-muted-foreground">
                  ({product.ratingCount.toLocaleString("fa-IR")} نظر)
                </span>

                <span className="h-1 w-1 rounded-full bg-border" />

                <span
                  className={`flex items-center gap-1 text-sm ${
                    inStock ? "text-emerald-600" : "text-destructive"
                  }`}
                >
                  <Check size={15} />
                  {inStock ? "موجود در انبار" : "ناموجود"}
                </span>
              </div>
            </div>

            <div className="h-px bg-border" />

            <div className="space-y-2">
              <h2 className="font-semibold">معرفی محصول</h2>
              <p className="text-sm leading-8 text-muted-foreground">
                {product.description?.trim() || product.shortDescription?.trim() || "توضیحاتی برای این محصول ثبت نشده است."}
              </p>
            </div>

            {product.variants.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-semibold">انتخاب مدل</h2>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const label = [variant.color, variant.size].filter(Boolean).join(" / ") || variant.sku || `مدل ${variant.id}`
                    const selected = variant.id === selectedVariantId
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`rounded-xl border px-4 py-2 text-sm transition ${
                          selected
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h2 className="font-semibold">ویژگی‌های محصول</h2>
              {specs.length > 0 ? (
                specs.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between border-b border-border/60 pb-3 text-sm"
                  >
                    <span className="text-muted-foreground">{key}</span>
                    <span className="font-medium">{value}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">ویژگی ثبت‌شده‌ای برای این محصول موجود نیست.</p>
              )}
            </div>
          </section>

          <aside className="min-w-0">
            <Card className="sticky top-24 space-y-5 rounded-3xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">فروشنده</span>
                <span className="text-sm font-semibold">فروشگاه اصلی</span>
              </div>

              <div className="h-px bg-border" />

              <div className="space-y-2">
                {product.discount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">قیمت اصلی</span>
                    <span className="text-sm text-muted-foreground line-through">
                      {formatPrice(basePrice)} تومان
                    </span>
                  </div>
                )}

                <div className="flex items-end justify-between">
                  <span className="text-sm text-muted-foreground">قیمت نهایی</span>
                  <span className="text-2xl font-bold text-primary">
                    {formatPrice(finalPrice)} تومان
                  </span>
                </div>
              </div>

              <div className="h-px bg-border" />

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">تعداد</span>
                <div className="flex items-center gap-3 rounded-xl border p-1">
                  <button
                    type="button"
                    disabled={!inStock || quantity >= availableStock}
                    onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                    className="rounded-lg p-2 transition hover:bg-muted disabled:opacity-40"
                  >
                    <Plus size={16} />
                  </button>

                  <span className="min-w-5 text-center font-semibold">
                    {quantity.toLocaleString("fa-IR")}
                  </span>

                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="rounded-lg p-2 transition hover:bg-muted disabled:opacity-40"
                  >
                    <Minus size={16} />
                  </button>
                </div>
              </div>

              <AddToCartButton
                productId={product.id}
                variantId={selectedVariantId}
                quantity={quantity}
                disabled={!inStock}
                label={inStock ? "افزودن به سبد خرید" : "ناموجود"}
                className="h-12 w-full rounded-xl text-base font-semibold"
              />

              <div className="grid grid-cols-2 gap-2">
                <WishlistButton
                  productId={product.id}
                  variant="outline"
                  size="md"
                  showLabel
                  className="h-11 rounded-xl"
                />

                <Button
                  variant="outline"
                  className="h-11 rounded-xl"
                  onClick={handleShare}
                  type="button"
                >
                  <Share2 size={17} />
                  اشتراک
                </Button>
              </div>

              <div className="space-y-4 border-t pt-4">
                {[
                  { icon: Truck, title: "ارسال سریع", text: "ارسال به سراسر کشور" },
                  { icon: ShieldCheck, title: "ضمانت اصالت کالا", text: "تضمین کیفیت محصول" },
                  { icon: RotateCcw, title: "ضمانت بازگشت", text: "امکان بازگشت طبق شرایط فروشگاه" },
                  { icon: Package, title: "بسته‌بندی مطمئن", text: "ارسال ایمن سفارش" },
                ].map((item) => (
                  <div key={item.title} className="flex items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <item.icon size={19} className="text-muted-foreground" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </aside>
        </div>

        <section className="mt-12 rounded-3xl border bg-card p-4 sm:p-7">
          <div className="flex gap-6 overflow-x-auto border-b">
            {[
              ["description", "توضیحات"],
              ["specifications", "مشخصات فنی"],
              ["reviews", "نظرات کاربران"],
              ["questions", "پرسش و پاسخ"],
            ].map(([key, title]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`shrink-0 border-b-2 pb-4 text-sm font-semibold transition ${
                  activeTab === key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {title}
              </button>
            ))}
          </div>

          <div className="min-h-40 py-7">
            {activeTab === "description" && (
              <div className="max-w-4xl space-y-3">
                <h3 className="text-lg font-bold">درباره محصول</h3>
                <p className="text-sm leading-9 text-muted-foreground">
                  {product.description?.trim() || product.shortDescription?.trim() || "توضیحاتی برای این محصول ثبت نشده است."}
                </p>
              </div>
            )}

            {activeTab === "specifications" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {specs.length > 0 ? (
                  specs.map(([key, value]) => (
                    <div key={key} className="flex justify-between rounded-xl bg-muted/50 p-4 text-sm">
                      <span className="text-muted-foreground">{key}</span>
                      <span className="font-semibold">{String(value)}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground">مشخصاتی ثبت نشده است.</div>
                )}
              </div>
            )}

            {activeTab === "reviews" && (
              <div className="space-y-4">
                {reviews.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    هنوز نظر تأییدشده‌ای ثبت نشده است.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reviews.map((review) => (
                      <article
                        key={review.id}
                        className="rounded-xl border border-border bg-muted/30 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold">{review.userName}</p>
                            <span className="rounded-md bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success-strong">
                              خرید تأییدشده
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {formatJalali(review.createdAt)}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center gap-1">
                          {Array.from({ length: 5 }, (_, index) => (
                            <Star
                              key={index}
                              size={14}
                              className={
                                index < review.rating
                                  ? "fill-warning text-warning"
                                  : "text-border"
                              }
                            />
                          ))}
                        </div>

                        <p className="mt-2 text-sm leading-7 text-muted-foreground">
                          {review.comment?.trim() || "بدون متن"}
                        </p>
                      </article>
                    ))}
                  </div>
                )}

                <ProductReviewForm
                  productId={product.id}
                  context={reviewContext}
                  isAuthenticated={isAuthenticated}
                />
              </div>
            )}

            {activeTab === "questions" && (
              <div className="space-y-4">
                {questionSection.customerQuestions.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-foreground">
                      پرسش‌های شما
                    </h3>

                    {questionSection.customerQuestions.map((item) => (
                      <article
                        key={`own-${item.id}`}
                        className="rounded-xl border border-primary/30 bg-primary/5 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {item.question}
                          </p>
                          <span className="rounded-lg bg-warning-soft px-2 py-1 text-[10px] font-bold text-warning-strong">
                            {QUESTION_STATUS_LABEL[item.status] ?? item.status}
                          </span>
                        </div>

                        {item.answer ? (
                          <p className="mt-2 rounded-lg bg-background/70 p-3 text-sm leading-7 text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              پاسخ کارشناس:{" "}
                            </span>
                            {item.answer}
                          </p>
                        ) : (
                          <p className="mt-2 text-xs text-muted-foreground">
                            پرسش شما در صف بررسی کارشناسان است.
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-foreground">
                    پرسش و پاسخ کاربران
                  </h3>

                  {questionSection.questions.length === 0 ? (
                    <div className="text-sm text-muted-foreground">
                      هنوز پرسش پاسخ‌داده‌شده‌ای ثبت نشده است.
                    </div>
                  ) : (
                    questionSection.questions.map((item) => (
                      <article
                        key={item.id}
                        id={`question-${item.id}`}
                        className="rounded-xl border border-border bg-muted/30 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {item.question}
                          </p>
                          <span className="text-[10px] text-muted-foreground">
                            {formatJalali(item.createdAt)}
                          </span>
                        </div>

                        <p className="mt-2 rounded-lg bg-background/70 p-3 text-sm leading-7 text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            پاسخ کارشناس:{" "}
                          </span>
                          {item.answer}
                        </p>
                      </article>
                    ))
                  )}
                </div>

                <ProductQuestionForm
                  productId={product.id}
                  isAuthenticated={isAuthenticated}
                />
              </div>
            )}
          </div>
        </section>

        {recommendations.length > 0 && (
          <section className="mt-12 rounded-3xl border bg-card p-4 sm:p-7">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="mb-1.5 text-sm font-medium text-primary">
                  پیشنهاد برای شما
                </p>

                <h2 className="text-xl font-bold sm:text-2xl">
                  محصولات مشابه
                </h2>

                <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">
                  محصولاتی که ممکن است دوست داشته باشید.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {recommendations.map((item) => {
                const product: ProductCardData = {
                  id: item.id,
                  name: item.name,
                  slug: item.slug,
                  brand: item.brand,
                  price: item.price,
                  discount: item.discount,
                  rating: item.rating,
                  ratingCount: item.ratingCount,
                  isFeatured: false,
                  media: item.media,
                  shortDescription: null,
                }

                return (
                  <ProductCard
                    key={item.id}
                    product={product}
                    fallbackImage={FALLBACK_IMAGE}
                  />
                )
              })}
            </div>
          </section>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur-lg lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">قیمت نهایی</p>
            <p className="truncate font-bold text-primary">{formatPrice(finalPrice)} تومان</p>
          </div>
          <AddToCartButton
            productId={product.id}
            variantId={selectedVariantId}
            quantity={quantity}
            disabled={!inStock}
            label={inStock ? "افزودن به سبد" : "ناموجود"}
            className="h-11 shrink-0 rounded-xl px-6"
          />
        </div>
      </div>
    </main>
  )
}