"use client"

import { useState, useTransition } from "react"
import { RotateCcw } from "lucide-react"

import { Button } from "@/components/ui"

import { refundPaymentAction } from "../actions/refund"

export default function RefundPaymentButton({
  paymentId,
  disabled,
}: {
  paymentId: number
  disabled?: boolean
}) {
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const refund = () => {
    if (
      !window.confirm(
        "بازگشت وجه شبیه‌سازی‌شده انجام شود؟ سفارش نیز لغو خواهد شد."
      )
    ) {
      return
    }

    startTransition(async () => {
      const result = await refundPaymentAction(paymentId)

      if (!result.success) {
        setMessage(result.message ?? "بازگشت وجه انجام نشد.")
      } else {
        setMessage(result.message ?? "بازگشت وجه انجام شد.")
      }
    })
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        loading={pending}
        disabled={pending || disabled}
        onClick={refund}
      >
        <RotateCcw className="h-4 w-4" />
        بازگشت وجه آزمایشی
      </Button>

      {message && (
        <p className="text-xs text-muted-foreground">{message}</p>
      )}
    </div>
  )
}
