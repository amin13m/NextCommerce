"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Minus,
  PackageOpen,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"

import { clearCartAction } from "../actions/clear-cart"
import { removeCartItemAction } from "../actions/remove-cart-item"
import { updateCartItemAction } from "../actions/update-cart-item"
import type { CartData, CartItemData } from "../types"

interface CartViewProps {
  cart: CartData | null
  isGuest?: boolean
}

const FALLBACK_IMAGE = "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg"

export default function CartView({ cart, isGuest = false }: CartViewProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{
    success: boolean
    text: string
  } | null>(null)

  const run = (task: () => Promise<{ success: boolean; message?: string }>) => {
    startTransition(async () => {
      const result = await task()
      setMessage({
        success: result.success,
        text: result.message ?? "",
      })
      router.refresh()
    })
  }

  const updateQuantity = (item: CartItemData, quantity: number) => {
    run(() => updateCartItemAction({ itemId: item.id, quantity }))
  }

  const removeItem = (item: CartItemData) => {
    if (!window.confirm(`«${item.name}» از سبد خرید حذف شود؟`)) return
    run(() => removeCartItemAction(item.id))
  }

  const clear = () => {
    if (!window.confirm("تمام محصولات از سبد خرید حذف شوند؟")) return
    run(() => clearCartAction())
  }

  if (!cart || cart.items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShoppingBag className="h-7 w-7" />
          </span>

          <div>
            <h2 className="text-lg font-bold">سبد خرید شما خالی است</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              محصولات مورد علاقه خود را به سبد خرید اضافه کنید.
            </p>
          </div>

          <Button asChild>
            <Link href="/products">مشاهده محصولات</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        {message?.text && (
          <p
            role={message.success ? "status" : "alert"}
            className={
              message.success
                ? "rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-sm text-success-strong"
                : "rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
            }
          >
            {message.text}
          </p>
        )}

        {cart.items.map((item) => {
          const image =
            item.media.find((media) => media.isPrimary)?.url ??
            item.media[0]?.url ??
            FALLBACK_IMAGE

          return (
            <Card key={item.id} className={!item.isAvailable ? "opacity-80" : ""}>
              <CardContent className="flex flex-col gap-4 sm:flex-row">
                <Link
                  href={`/products/${item.slug}`}
                  className="relative h-28 w-full shrink-0 overflow-hidden rounded-2xl border bg-muted sm:h-28 sm:w-28"
                >
                  <Image
                    src={image}
                    alt={item.name}
                    fill
                    sizes="112px"
                    className="object-cover"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link
                        href={`/products/${item.slug}`}
                        className="line-clamp-2 font-semibold transition hover:text-primary"
                      >
                        {item.name}
                      </Link>

                      {!item.isAvailable ? (
                        <Badge variant="destructive">ناموجود</Badge>
                      ) : item.quantity >= item.stock ? (
                        <Badge variant="warning">
                          حداکثر موجودی
                        </Badge>
                      ) : null}
                    </div>

                    {item.variantLabel && (
                      <p className="text-sm text-muted-foreground">
                        {item.variantLabel}
                      </p>
                    )}

                    {item.brand && (
                      <p className="text-xs text-muted-foreground">
                        {item.brand}
                      </p>
                    )}

                    {item.isAvailable && item.stock <= 5 && (
                      <p className="text-xs text-warning-strong">
                        تنها {item.stock.toLocaleString("fa-IR")} عدد در انبار
                        باقی مانده است.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex items-center gap-2 rounded-xl border p-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="!h-8 !w-8 !min-h-0 !min-w-0 !p-0"
                        aria-label="افزایش تعداد"
                        disabled={pending || !item.isAvailable || item.quantity >= item.stock}
                        onClick={() => updateQuantity(item, item.quantity + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>

                      <span className="min-w-8 text-center text-sm font-semibold">
                        {item.quantity.toLocaleString("fa-IR")}
                      </span>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="!h-8 !w-8 !min-h-0 !min-w-0 !p-0"
                        aria-label="کاهش تعداد"
                        disabled={pending || item.quantity <= 1}
                        onClick={() => updateQuantity(item, item.quantity - 1)}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="text-left">
                      <p className="font-bold">
                        {formatPrice(item.unitPrice * item.quantity)}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          تومان
                        </span>
                      </p>

                      {item.discount > 0 && (
                        <p className="text-xs text-muted-foreground line-through">
                          {formatPrice(item.basePrice * item.quantity)} تومان
                        </p>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      disabled={pending}
                      onClick={() => removeItem(item)}
                    >
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}

        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            disabled={pending}
            onClick={clear}
          >
            <Trash2 className="h-4 w-4" />
            خالی کردن سبد خرید
          </Button>
        </div>
      </div>

      <aside>
        <Card className="sticky top-24">
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <PackageOpen className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">خلاصه سفارش</h2>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">تعداد اقلام</span>
                <span>{cart.itemCount.toLocaleString("fa-IR")} عدد</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">جمع قیمت</span>
                <span>{formatPrice(cart.subtotal)} تومان</span>
              </div>

              {cart.discountTotal > 0 && (
                <div className="flex items-center justify-between text-success-strong">
                  <span>تخفیف</span>
                  <span>-{formatPrice(cart.discountTotal)} تومان</span>
                </div>
              )}

              <div className="h-px bg-border" />

              <div className="flex items-center justify-between text-base font-bold">
                <span>مبلغ قابل پرداخت</span>
                <span className="text-primary">
                  {formatPrice(cart.total)} تومان
                </span>
              </div>
            </div>

            {cart.unavailableCount > 0 && (
              <p className="rounded-xl border border-warning/20 bg-warning-soft px-3 py-2 text-xs text-warning-strong">
                {cart.unavailableCount.toLocaleString("fa-IR")} محصول موجود
                نیست. برای ادامه، آن را از سبد حذف کنید.
              </p>
            )}

            {isGuest && (
              <p className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                سبد خرید شما به‌صورت مهمان ذخیره شده است. برای نهایی‌کردن
                سفارش وارد حساب کاربری شوید؛ سبد شما پس از ورود منتقل می‌شود.
              </p>
            )}

            {cart.unavailableCount === 0 ? (
              <Button asChild className="w-full">
                <Link
                  href={
                    isGuest
                      ? "/login?next=%2Fcheckout"
                      : "/checkout"
                  }
                >
                  ادامه و ثبت سفارش
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button type="button" className="w-full" disabled>
                ادامه و ثبت سفارش
              </Button>
            )}

            <Button asChild variant="outline" className="w-full">
              <Link href="/products">ادامه خرید</Link>
            </Button>
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}
