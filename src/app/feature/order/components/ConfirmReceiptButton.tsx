"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { PackageCheck } from "lucide-react"

import { Button } from "@/components/ui"

import { confirmReceiptAction } from "../actions/confirm-receipt"

export default function ConfirmReceiptButton({
  orderId,
}: {
  orderId: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{
    success: boolean
    text: string
  } | null>(null)

  const confirm = () => {
    if (
      !window.confirm(
        "دریافت این سفارش را تأیید می‌کنید؟ این عمل قابل بازگشت نیست."
      )
    ) {
      return
    }

    startTransition(async () => {
      const result = await confirmReceiptAction(orderId)

      if (!result.success) {
        setMessage({ success: false, text: result.message })
        router.refresh()
        return
      }

      setMessage({
        success: true,
        text: "دریافت سفارش با موفقیت تأیید شد.",
      })
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        size="sm"
        loading={pending}
        disabled={pending}
        onClick={confirm}
      >
        <PackageCheck className="h-4 w-4" />
        تأیید دریافت سفارش
      </Button>

      {message && (
        <p
          className={
            message.success
              ? "text-xs text-success-strong"
              : "text-xs text-destructive"
          }
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
