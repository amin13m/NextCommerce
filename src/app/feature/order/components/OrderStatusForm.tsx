"use client"

import { useActionState, useEffect } from "react"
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

export default function OrderStatusForm({
  orderId,
  allowedTransitions,
}: {
  orderId: number
  allowedTransitions: OrderStatus[]
}) {
  const router = useRouter()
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
    <form action={formAction} className="space-y-4">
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
        <Select id="status" name="status" required>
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
