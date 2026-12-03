"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Ban } from "lucide-react"

import { Button } from "@/components/ui"

import { cancelOrderAction } from "../actions/cancel-order"

export default function CancelOrderButton({
  orderId,
}: {
  orderId: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  const cancel = () => {
    if (
      !window.confirm(
        "سفارش لغو شود؟ در صورت پرداخت آنلاین، مبلغ به‌صورت آزمایشی بازگردانده می‌شود."
      )
    ) {
      return
    }

    startTransition(async () => {
      const result = await cancelOrderAction(orderId)

      if (!result.success) {
        setMessage(result.message)
        return
      }

      setMessage("سفارش لغو شد.")
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={pending}
        disabled={pending}
        onClick={cancel}
        className="text-destructive"
      >
        <Ban className="h-4 w-4" />
        لغو سفارش
      </Button>

      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  )
}
