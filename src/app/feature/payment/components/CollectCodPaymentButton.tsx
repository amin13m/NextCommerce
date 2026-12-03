"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { HandCoins } from "lucide-react"

import { Button, FormField, Textarea } from "@/components/ui"

import { collectCodPaymentAction } from "../actions/collect-cod-payment"

export default function CollectCodPaymentButton({
  paymentId,
  amountLabel,
  disabled,
}: {
  paymentId: number
  amountLabel: string
  disabled?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [note, setNote] = useState("")
  const [message, setMessage] = useState<{
    success: boolean
    text: string
  } | null>(null)

  const collect = () => {
    if (
      !window.confirm(
        `دریافت مبلغ ${amountLabel} تومان نقدی ثبت شود؟ این عملیات قابل بازگشت نیست.`
      )
    ) {
      return
    }

    startTransition(async () => {
      const result = await collectCodPaymentAction(paymentId, note)

      setMessage({
        success: result.success,
        text: result.message ?? "عملیات انجام شد.",
      })

      if (result.success) {
        setNote("")
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-4">
      <FormField
        label="یادداشت دریافت وجه"
        htmlFor="cod-note"
        description="اختیاری — در سابقه حسابرسی ثبت می‌شود."
      >
        <Textarea
          id="cod-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="مثلاً: دریافت نقدی توسط پیک"
        />
      </FormField>

      <Button
        type="button"
        loading={pending}
        disabled={pending || disabled}
        onClick={collect}
      >
        <HandCoins className="h-4 w-4" />
        ثبت دریافت وجه
      </Button>

      {message && (
        <p
          role="status"
          className={
            message.success
              ? "text-xs text-success-strong"
              : "text-xs text-danger-strong"
          }
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
