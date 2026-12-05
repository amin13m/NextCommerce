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

import {
  advanceFulfillmentAction,
  assignFulfillmentAction,
} from "../actions/manage"
import {
  FULFILLMENT_STATUS_META,
  type FulfillmentMutationResult,
  type FulfillmentStatus,
} from "../types"

const initial: FulfillmentMutationResult = { success: false, message: "" }

export function ActionFeedback({
  state,
}: {
  state: FulfillmentMutationResult
}) {
  if (!state.message) return null

  return (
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
  )
}

export interface AssignmentOptions {
  warehouses: Array<{ id: number; name: string; isDefault: boolean }>
  staff: Array<{ id: number; name: string }>
  couriers: Array<{ id: number; name: string }>
}

export function FulfillmentAssignForm({
  fulfillmentId,
  options,
  current,
}: {
  fulfillmentId: number
  options: AssignmentOptions
  current: {
    warehouseId: number | null
    assignedUserId: number | null
    courierId: number | null
    trackingCode: string | null
  }
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    assignFulfillmentAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="fulfillmentId" value={fulfillmentId} />

      <ActionFeedback state={state} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="انبار آماده‌سازی" htmlFor="warehouseId">
          <Select
            id="warehouseId"
            name="warehouseId"
            defaultValue={current.warehouseId ?? ""}
          >
            <option value="">بدون تغییر</option>
            {options.warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
                {warehouse.isDefault ? " (پیش‌فرض)" : ""}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="کارمند آماده‌سازی" htmlFor="assignedUserId">
          <Select
            id="assignedUserId"
            name="assignedUserId"
            defaultValue={current.assignedUserId ?? ""}
          >
            <option value="">بدون تغییر</option>
            {options.staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="پیک" htmlFor="courierId">
          <Select
            id="courierId"
            name="courierId"
            defaultValue={current.courierId ?? ""}
          >
            <option value="">بدون تغییر</option>
            {options.couriers.map((courier) => (
              <option key={courier.id} value={courier.id}>
                {courier.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="کد رهگیری" htmlFor="trackingCode">
          <Input
            id="trackingCode"
            name="trackingCode"
            dir="ltr"
            defaultValue={current.trackingCode ?? ""}
            placeholder="اختیاری"
          />
        </FormField>
      </div>

      <FormField label="یادداشت تخصیص" htmlFor="assign-note">
        <Input id="assign-note" name="note" placeholder="اختیاری" />
      </FormField>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت تخصیص
      </Button>
    </form>
  )
}

const transitionLabels: Partial<Record<FulfillmentStatus, string>> = {
  assigned: "تخصیص مجدد",
  picking: "شروع برداشت کالا",
  picked: "تأیید برداشت",
  packing: "شروع بسته‌بندی",
  packed: "اتمام بسته‌بندی",
  ready_for_dispatch: "آماده ارسال",
  courier_assigned: "ثبت تخصیص پیک",
  picked_up: "تأیید تحویل به پیک",
  out_for_delivery: "در مسیر تحویل",
  delivered: "تحویل موفق",
  failed_delivery: "تحویل ناموفق",
  exception: "ثبت استثنا",
  pending_review: "بازگشت به بررسی",
}

export function FulfillmentTransitionForm({
  fulfillmentId,
  allowedTransitions,
}: {
  fulfillmentId: number
  allowedTransitions: FulfillmentStatus[]
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    advanceFulfillmentAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  if (allowedTransitions.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        این سفارش در وضعیت نهایی است و اقدام بعدی ندارد.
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
          !window.confirm("تحویل موفق این سفارش ثبت شود؟ این عمل قابل بازگشت نیست.")
        ) {
          event.preventDefault()
          return
        }

        if (
          status === "failed_delivery" &&
          !window.confirm("تحویل ناموفق ثبت شود و برای پیگیری به مدیر ارجاع شود؟")
        ) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="fulfillmentId" value={fulfillmentId} />

      <ActionFeedback state={state} />

      <FormField label="اقدام بعدی" htmlFor="status" required>
        <Select id="status" name="status" defaultValue={allowedTransitions[0]}>
          {allowedTransitions.map((status) => (
            <option key={status} value={status}>
              {transitionLabels[status] ??
                FULFILLMENT_STATUS_META[status].label}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField label="یادداشت عملیات" htmlFor="fulfillment-note">
        <Textarea
          id="fulfillment-note"
          name="note"
          className="min-h-20"
          placeholder="توضیح اختیاری برای تاریخچه"
        />
      </FormField>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="دلیل تحویل ناموفق"
          htmlFor="failureReason"
          description="برای ثبت تحویل ناموفق الزامی است."
        >
          <Input
            id="failureReason"
            name="failureReason"
            placeholder="مثلاً مشتری پاسخ نداد"
          />
        </FormField>

        <FormField label="یادداشت استثنا" htmlFor="exceptionNote">
          <Input
            id="exceptionNote"
            name="exceptionNote"
            placeholder="در صورت نیاز به بررسی"
          />
        </FormField>

        <FormField label="مدرک تحویل" htmlFor="proofOfDelivery">
          <Input
            id="proofOfDelivery"
            name="proofOfDelivery"
            placeholder="کد/لینک رسید یا تصویر"
          />
        </FormField>

        <FormField label="کد رهگیری" htmlFor="trackingCodeTransition">
          <Input
            id="trackingCodeTransition"
            name="trackingCode"
            dir="ltr"
            placeholder="اختیاری"
          />
        </FormField>
      </div>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت اقدام
      </Button>
    </form>
  )
}
