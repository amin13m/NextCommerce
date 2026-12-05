"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/ui"

import { courierTransitionAction } from "../actions/manage"
import { ActionFeedback } from "./FulfillmentControls"
import {
  FULFILLMENT_STATUS_META,
  type FulfillmentMutationResult,
  type FulfillmentStatus,
} from "../types"

const initial: FulfillmentMutationResult = { success: false, message: "" }

const labels: Partial<Record<FulfillmentStatus, string>> = {
  picked_up: "تأیید تحویل گرفتن مرسوله",
  out_for_delivery: "شروع مسیر تحویل",
  delivered: "تحویل موفق به مشتری",
  failed_delivery: "ثبت تحویل ناموفق",
}

export function CourierTransitionForm({
  fulfillmentId,
  allowedTransitions,
}: {
  fulfillmentId: number
  allowedTransitions: FulfillmentStatus[]
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    courierTransitionAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  if (allowedTransitions.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        برای این مرسوله اقدام بعدی تعریف نشده است.
      </p>
    )
  }

  return (
    <form
      action={formAction}
      className="space-y-4"
      onSubmit={(event) => {
        const data = new FormData(event.currentTarget)
        const status = String(data.get("status") ?? "")

        if (
          status === "delivered" &&
          !window.confirm("تحویل موفق مرسوله ثبت شود؟")
        ) {
          event.preventDefault()
          return
        }

        if (
          status === "failed_delivery" &&
          !window.confirm("تحویل ناموفق ثبت شود؟")
        ) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="fulfillmentId" value={fulfillmentId} />

      <ActionFeedback state={state} />

      <FormField label="وضعیت جدید" htmlFor={`courier-status-${fulfillmentId}`} required>
        <Select
          id={`courier-status-${fulfillmentId}`}
          name="status"
          defaultValue={allowedTransitions[0]}
        >
          {allowedTransitions.map((status) => (
            <option key={status} value={status}>
              {labels[status] ?? FULFILLMENT_STATUS_META[status].label}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField label="دلیل ناموفق بودن" htmlFor={`courier-failure-${fulfillmentId}`}>
        <Input
          id={`courier-failure-${fulfillmentId}`}
          name="failureReason"
          placeholder="در صورت تحویل ناموفق الزامی است"
        />
      </FormField>

      <FormField label="مدرک تحویل" htmlFor={`courier-proof-${fulfillmentId}`}>
        <Input
          id={`courier-proof-${fulfillmentId}`}
          name="proofOfDelivery"
          placeholder="کد رسید، لینک تصویر یا توضیح"
        />
      </FormField>

      <FormField label="یادداشت" htmlFor={`courier-note-${fulfillmentId}`}>
        <Textarea
          id={`courier-note-${fulfillmentId}`}
          name="note"
          className="min-h-20"
          placeholder="توضیح اختیاری"
        />
      </FormField>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت وضعیت
      </Button>
    </form>
  )
}

export function CourierQuickAction({
  fulfillmentId,
  status,
  label,
  variant = "primary",
}: {
  fulfillmentId: number
  status: FulfillmentStatus
  label: string
  variant?: "primary" | "outline" | "destructive"
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    courierTransitionAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`${label} ثبت شود؟`)) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="fulfillmentId" value={fulfillmentId} />
      <input type="hidden" name="status" value={status} />
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={isPending}
        loading={isPending}
      >
        {label}
      </Button>

      {state.message && !state.success && (
        <span className="mt-1 block text-[10px] text-danger-strong">
          {state.message}
        </span>
      )}
    </form>
  )
}
