"use client"

import { useActionState, useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { MapPin, TicketPercent } from "lucide-react"

import { Badge, Button, Card, CardContent, Input } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"
import { applyCouponAction } from "@/app/feature/coupon/actions"
import type {
  CouponValidationResult,
} from "@/app/feature/coupon/types"
import type { AddressData } from "@/app/feature/profile/types"
import type { CartData } from "@/app/feature/cart/types"
import type { CheckoutPaymentMethod } from "@/app/feature/settings/types"

import { placeOrderAction, type PlaceOrderState } from "../actions/place-order"

const initialState: PlaceOrderState = { success: false }

interface CheckoutFormProps {
  cart: CartData
  addresses: AddressData[]
  paymentMethods: CheckoutPaymentMethod[]
}

const FALLBACK_IMAGE = "/uploads/asus-rog-strix-helios-black-1-1500x1500.jpg"

export default function CheckoutForm({
  cart,
  addresses,
  paymentMethods,
}: CheckoutFormProps) {
  const [state, action, pending] = useActionState(
    placeOrderAction,
    initialState
  )

  const [couponCode, setCouponCode] = useState("")
  const [coupon, setCoupon] = useState<CouponValidationResult | null>(null)
  const [isApplyingCoupon, startCouponTransition] = useTransition()

  const couponDiscount = coupon?.ok ? coupon.discountAmount : 0
  const payableTotal = coupon?.ok ? coupon.total : cart.total

  function applyCoupon() {
    const code = couponCode.trim()

    if (!code) {
      setCoupon({ ok: false, message: "کد تخفیف را وارد کنید." })
      return
    }

    startCouponTransition(async () => {
      const result = await applyCouponAction(code, cart.total)
      setCoupon(result)
    })
  }

  const defaultAddressId =
    addresses.find((address) => address.isDefault)?.id ?? addresses[0]?.id

  const availableMethods = paymentMethods.filter(
    (method) => method.available
  )
  const defaultPaymentMethod = availableMethods[0]?.method

  return (
    <form
      action={action}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
    >
      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-bold">آدرس تحویل</h2>
              </div>

              <Button asChild variant="ghost" size="sm">
                <Link href="/profile">مدیریت آدرس‌ها</Link>
              </Button>
            </div>

            <div className="grid gap-3">
              {addresses.map((address) => (
                <label
                  key={address.id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-muted/20 p-4 transition hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40"
                >
                  <input
                    type="radio"
                    name="addressId"
                    value={address.id}
                    defaultChecked={address.id === defaultAddressId}
                    required
                    className="mt-1 h-4 w-4 accent-primary"
                  />

                  <span className="min-w-0 flex-1 space-y-1 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{address.city}</span>
                      {address.isDefault && (
                        <Badge variant="success">پیش‌فرض</Badge>
                      )}
                    </span>

                    <span className="block text-muted-foreground">
                      {address.street}
                    </span>

                    <span className="block text-xs text-muted-foreground" dir="ltr">
                      {address.postalCode}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-lg font-bold">محصولات سفارش</h2>

            <div className="divide-y divide-border">
              {cart.items.map((item) => {
                const image =
                  item.media.find((media) => media.isPrimary)?.url ??
                  item.media[0]?.url ??
                  FALLBACK_IMAGE

                return (
                  <div key={item.id} className="flex items-center gap-3 py-3">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-muted">
                      <Image
                        src={image}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-semibold">
                        {item.name}
                      </p>
                      {item.variantLabel && (
                        <p className="text-xs text-muted-foreground">
                          {item.variantLabel}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.quantity.toLocaleString("fa-IR")} ×{" "}
                        {formatPrice(item.unitPrice)} تومان
                      </p>
                    </div>

                    <p className="shrink-0 text-sm font-bold">
                      {formatPrice(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <aside>
        <Card className="sticky top-24">
          <CardContent className="space-y-4">
            <h2 className="text-lg font-bold">پرداخت</h2>

            <div className="space-y-3">
              {paymentMethods.length === 0 && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs leading-6 text-danger-strong"
                >
                  در حال حاضر هیچ روش پرداختی توسط مدیر فروشگاه فعال نشده
                  است. لطفاً بعداً تلاش کنید یا با پشتیبانی تماس بگیرید.
                </p>
              )}

              {paymentMethods.map((method) => {
                const checked = method.method === defaultPaymentMethod

                return (
                  <label
                    key={method.method}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/30 p-3 text-sm transition hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40 ${
                      method.available ? "" : "cursor-not-allowed opacity-65"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.method}
                      defaultChecked={checked}
                      disabled={!method.available}
                      required={method.available}
                      className="mt-1 h-4 w-4 accent-primary"
                    />

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-medium">
                        {method.label}

                        {method.badge && (
                          <Badge variant="warning">{method.badge}</Badge>
                        )}
                      </span>

                      <span className="mt-1 block text-xs leading-6 text-muted-foreground">
                        {method.description}
                      </span>

                      {method.unavailableReason && (
                        <span className="mt-1 block text-[11px] font-semibold text-danger-strong">
                          {method.unavailableReason}
                        </span>
                      )}

                      {method.method === "cod" && method.available && (
                        <Link
                          href="/profile?next=%2Fcheckout&reason=cod"
                          className="mt-1 inline-block text-[11px] font-semibold text-primary hover:text-primary-hover"
                        >
                          تکمیل اطلاعات حساب
                        </Link>
                      )}
                    </span>
                  </label>
                )
              })}

              {paymentMethods.length > 0 && !defaultPaymentMethod && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-xs leading-6 text-danger-strong"
                >
                  برای مبلغ این سفارش هیچ روش پرداخت فعالی در دسترس نیست.
                  سبد خرید یا شرایط پرداخت را بررسی کنید.
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <label
                htmlFor="couponCode"
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <TicketPercent size={16} className="text-primary" />
                کد تخفیف
              </label>

              <div className="flex gap-2">
                <Input
                  id="couponCode"
                  name="couponCode"
                  value={couponCode}
                  onChange={(event) => {
                    setCouponCode(event.target.value)
                    if (coupon) setCoupon(null)
                  }}
                  placeholder="مثلاً WELCOME10"
                  className="h-10"
                  dir="ltr"
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={isApplyingCoupon}
                  onClick={applyCoupon}
                >
                  اعمال
                </Button>
              </div>

              {coupon && (
                <p
                  role="alert"
                  className={`text-xs font-semibold ${
                    coupon.ok ? "text-success-strong" : "text-danger-strong"
                  }`}
                >
                  {coupon.ok
                    ? `کد تخفیف اعمال شد: ${formatPrice(
                        coupon.discountAmount
                      )} تومان تخفیف`
                    : coupon.message}
                </p>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">جمع قیمت</span>
                <span>{formatPrice(cart.subtotal)} تومان</span>
              </div>

              {cart.discountTotal > 0 && (
                <div className="flex items-center justify-between text-success-strong">
                  <span>تخفیف محصولات</span>
                  <span>-{formatPrice(cart.discountTotal)} تومان</span>
                </div>
              )}

              {couponDiscount > 0 && (
                <div className="flex items-center justify-between text-success-strong">
                  <span>تخفیف کد</span>
                  <span>-{formatPrice(couponDiscount)} تومان</span>
                </div>
              )}

              <div className="h-px bg-border" />

              <div className="flex items-center justify-between text-base font-bold">
                <span>مبلغ قابل پرداخت</span>
                <span className="text-primary">
                  {formatPrice(payableTotal)} تومان
                </span>
              </div>
            </div>

            {state.message && (
              <p
                role="alert"
                className="rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                {state.message}
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              loading={pending}
              disabled={
                pending ||
                addresses.length === 0 ||
                !defaultPaymentMethod
              }
            >
              {pending ? "در حال ثبت سفارش..." : "ثبت سفارش"}
            </Button>

            <Button asChild variant="outline" className="w-full">
              <Link href="/cart">بازگشت به سبد خرید</Link>
            </Button>
          </CardContent>
        </Card>
      </aside>
    </form>
  )
}
