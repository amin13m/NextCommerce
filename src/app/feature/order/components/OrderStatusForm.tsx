"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { Button, FormField, Select, Textarea } from "@/components/ui"

import { updateOrderStatusAction } from "../actions/update-status"
import {
  ORDER_STATUS_META,
  type OrderStatus,
} from "../types"
import type { OrderMutationResult } from "../service"

const initialState: OrderMutationResult = {
  success: false,
  message: "",
}

const CONFIRMATIONS: Partial<Record<OrderStatus, string>> = {
  canceled:
    "لغو سفارش انجام شود؟ در صورت پرداخت آنلاین موفق، مبلغ بازگردانده می‌شود و موجودی انبار آزاد خواهد شد.",
  delivered:
    "ثبت تحویل سفارش انجام شود؟ این رویداد به‌معنای تأیید دریافت توسط مشتری نیست و دریافت وجه COD همچنان جداست.",
}

export default function OrderStatusForm({
  orderId,
  allowedTransitions,
}: {
  orderId: number
  allowedTransitions: OrderStatus[]
}) {
  const router = useRouter()
  const [selected, setSelected] = useState<OrderStatus>(
    allowedTransitions[0]
  )
  const [state, formAction, isPending] = useActionState(
    updateOrderStatusAction,
    initialState
  )

  useEffect(() => {
    if (state.success) {
      router.refresh()
    }
  }, [state, router])

  if (allowedTransitions.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-muted/60 p-4 text-xs leading-6 text-muted-foreground">
        این سفارش در وضعیت نهایی قرار دارد و تغییر وضعیت دیگری برای آن مجاز
        نیست.
      </p>
    )
  }

  return (
    <form
      action={formAction}
      className="space-y-4"
      onSubmit={(event) => {
        const message = CONFIRMATIONS[selected]

        if (message && !window.confirm(message)) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="orderId" value={orderId} />

      {state.message && (
        <p
          role="status"
          className={`rounded-xl border p-3 text-xs leading-6 ${
            state.success
              ? "border-success/25 bg-success-soft text-success-strong"
              : "border-danger/25 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <FormField label="وضعیت جدید" htmlFor="status">
        <Select
          id="status"
          name="status"
          required
          value={selected}
          onChange={(event) =>
            setSelected(event.target.value as OrderStatus)
          }
        >
          {allowedTransitions.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_META[status].label}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField
        label="یادداشت"
        htmlFor="note"
        description="اختیاری — در تاریخچه سفارش ثبت می‌شود."
      >
        <Textarea
          id="note"
          name="note"
          rows={3}
          maxLength={500}
          placeholder="توضیح کوتاه درباره تغییر وضعیت"
        />
      </FormField>

      <Button type="submit" disabled={isPending} loading={isPending}>
        {isPending ? "در حال ثبت..." : "ثبت تغییر وضعیت"}
      </Button>
    </form>
  )
}
