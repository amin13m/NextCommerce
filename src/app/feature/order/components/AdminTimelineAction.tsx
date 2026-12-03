"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { Check } from "lucide-react"

import { Button } from "@/components/ui"

import { updateOrderStatusAction } from "../actions/update-status"
import type { OrderMutationResult } from "../service"
import type { OrderStatus } from "../types"

const initialState: OrderMutationResult = {
  success: false,
  message: "",
}

interface AdminTimelineActionProps {
  orderId: number
  status: OrderStatus
  label: string
  confirmMessage?: string
}

/**
 * One-click action for the current step of the admin workflow timeline.
 * It reuses the existing status action, so permissions, transition validation,
 * COD rules and audit logging remain unchanged.
 */
export default function AdminTimelineAction({
  orderId,
  status,
  label,
  confirmMessage,
}: AdminTimelineActionProps) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(
    updateOrderStatusAction,
    initialState
  )

  useEffect(() => {
    if (state.success) {
      router.refresh()
    }
  }, [state, router])

  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="status" value={status} />

      <Button type="submit" size="sm" loading={pending} disabled={pending}>
        <Check className="h-4 w-4" />
        {pending ? "در حال ثبت..." : label}
      </Button>

      {state.message && !state.success && (
        <p role="status" className="text-[11px] text-danger-strong">
          {state.message}
        </p>
      )}
    </form>
  )
}
