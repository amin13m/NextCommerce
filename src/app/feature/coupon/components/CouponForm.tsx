"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Card,
  CardContent,
  Input,
  Textarea,
} from "@/components/ui"

import {
  createCouponAction,
  updateCouponAction,
} from "../actions"
import type {
  CouponMutationResult,
  AdminCouponListItem,
} from "../types"

const initialState: CouponMutationResult = {
  success: false,
  message: "",
}

function toLocalInput(date: Date | null | undefined): string {
  if (!date) return ""

  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60 * 1000)

  return local.toISOString().slice(0, 16)
}

export default function CouponForm({
  coupon,
}: {
  coupon?: AdminCouponListItem
}) {
  const router = useRouter()
  const action = coupon ? updateCouponAction : createCouponAction
  const [state, formAction, pending] = useActionState(action, initialState)

  useEffect(() => {
    if (state.success) {
      router.push("/admin/discounts")
      router.refresh()
    }
  }, [state.success, router])

  return (
    <form action={formAction} className="space-y-5">
      {coupon && <input type="hidden" name="id" value={coupon.id} />}

      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="code" className="text-sm font-semibold">
              کد تخفیف
            </label>
            <Input
              id="code"
              name="code"
              required
              dir="ltr"
              defaultValue={coupon?.code ?? ""}
              placeholder="WELCOME10"
              maxLength={40}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="percent" className="text-sm font-semibold">
              درصد تخفیف
            </label>
            <Input
              id="percent"
              name="percent"
              type="number"
              min={0}
              max={100}
              defaultValue={coupon?.percent ?? 10}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="fixedAmount" className="text-sm font-semibold">
              مبلغ ثابت تخفیف (تومان)
            </label>
            <Input
              id="fixedAmount"
              name="fixedAmount"
              type="number"
              min={0}
              defaultValue={coupon?.fixedAmount ?? 0}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="maxDiscountAmount" className="text-sm font-semibold">
              سقف تخفیف برای درصدی (تومان)
            </label>
            <Input
              id="maxDiscountAmount"
              name="maxDiscountAmount"
              type="number"
              min={1}
              defaultValue={coupon?.maxDiscountAmount ?? ""}
              placeholder="بدون سقف"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="description" className="text-sm font-semibold">
              توضیح
            </label>
            <Textarea
              id="description"
              name="description"
              rows={2}
              maxLength={300}
              defaultValue={coupon?.description ?? ""}
              placeholder="توضیح کوتاه برای شناسایی این کمپین"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="minOrderAmount" className="text-sm font-semibold">
              حداقل مبلغ سفارش (تومان)
            </label>
            <Input
              id="minOrderAmount"
              name="minOrderAmount"
              type="number"
              min={0}
              defaultValue={coupon?.minOrderAmount ?? 0}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="maxUsage" className="text-sm font-semibold">
              سقف کل استفاده (خالی = نامحدود)
            </label>
            <Input
              id="maxUsage"
              name="maxUsage"
              type="number"
              min={1}
              defaultValue={coupon?.maxUsage ?? ""}
              placeholder="نامحدود"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="perUserLimit" className="text-sm font-semibold">
              سقف استفاده هر مشتری
            </label>
            <Input
              id="perUserLimit"
              name="perUserLimit"
              type="number"
              min={1}
              max={1000}
              defaultValue={coupon?.perUserLimit ?? 1}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="startsAt" className="text-sm font-semibold">
              تاریخ شروع
            </label>
            <Input
              id="startsAt"
              name="startsAt"
              type="datetime-local"
              defaultValue={toLocalInput(coupon?.startsAt)}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="expiresAt" className="text-sm font-semibold">
              تاریخ انقضا
            </label>
            <Input
              id="expiresAt"
              name="expiresAt"
              type="datetime-local"
              defaultValue={toLocalInput(coupon?.expiresAt)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={coupon?.isActive ?? true}
              className="h-4 w-4 accent-primary"
            />
            کد تخفیف فعال باشد
          </label>
        </CardContent>
      </Card>

      {state.message && (
        <p
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm ${
            state.success
              ? "border border-success/20 bg-success-soft text-success-strong"
              : "border border-danger/20 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {coupon ? "ذخیره تغییرات" : "ایجاد کد تخفیف"}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/discounts")}
        >
          انصراف
        </Button>
      </div>
    </form>
  )
}
