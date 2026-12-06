"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { Button, FormField, Select, Textarea } from "@/components/ui"

import { runTaskBusinessAction } from "../actions/business"
import type { TaskActionState } from "../types"

const initial: TaskActionState = { success: false, message: "" }

type PendingReceipt = {
  id: number
  quantity: number
  reference: string | null
  warehouseName: string
  createdAt: Date
}

type Courier = { id: number; name: string; email: string }

function Feedback({ state }: { state: TaskActionState }) {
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

function NoteField({
  label = "یادداشت / مستند عملیات",
  placeholder,
  required = false,
}: {
  label?: string
  placeholder?: string
  required?: boolean
}) {
  return (
    <FormField label={label} htmlFor="task-business-note">
      <Textarea
        id="task-business-note"
        name="note"
        rows={3}
        maxLength={2000}
        required={required}
        placeholder={placeholder ?? "توضیح کوتاه درباره عملیات انجام‌شده"}
      />
    </FormField>
  )
}

function Shell({
  title,
  description,
  children,
  state,
  isPending,
  action,
  taskId,
  paymentId,
  receiptId,
  submitLabel,
}: {
  title: string
  description: string
  children?: React.ReactNode
  state: TaskActionState
  isPending: boolean
  action: (formData: FormData) => void
  taskId: number
  paymentId?: number | null
  receiptId?: number | null
  submitLabel: string
}) {
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="taskId" value={taskId} />
      {paymentId ? (
        <input type="hidden" name="paymentId" value={paymentId} />
      ) : null}
      {receiptId ? (
        <input type="hidden" name="receiptId" value={receiptId} />
      ) : null}

      <div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
          {description}
        </p>
      </div>

      <Feedback state={state} />
      {children}

      <Button type="submit" disabled={isPending} loading={isPending}>
        {submitLabel}
      </Button>
    </form>
  )
}

/**
 * Task-specific operation panels. Every panel calls the existing business
 * service through `runTaskBusinessAction`; the task is only completed after the
 * service reports success.
 */
export function TaskBusinessForm({
  taskId,
  type,
  relatedType,
  paymentId = null,
  pendingReceipts = [],
  couriers = [],
}: {
  taskId: number
  type: string
  relatedType: string | null
  paymentId?: number | null
  pendingReceipts?: PendingReceipt[]
  couriers?: Courier[]
}) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(
    runTaskBusinessAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  if (type === "order_review") {
    return (
      <Shell
        title="تأیید و پردازش سفارش"
        description="با این عملیات وضعیت سفارش به «در حال پردازش» منتقل می‌شود و وظیفه بررسی پس از موفقیت عملیات بسته می‌شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        submitLabel="ثبت و تأیید سفارش"
      >
        <NoteField placeholder="شماره تماس مشتری یا نتیجه بررسی سفارش" />
      </Shell>
    )
  }

  if (type === "order_fulfillment") {
    return (
      <Shell
        title="ثبت ارسال و تکمیل آماده‌سازی"
        description="این عملیات سفارش را «ارسال‌شده» می‌کند و وظیفه آماده‌سازی پس از موفقیت ثبت ارسال بسته می‌شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        submitLabel="ثبت ارسال سفارش"
      >
        <NoteField placeholder="نام شرکت حمل، کد رهگیری یا توضیح بسته‌بندی" />
      </Shell>
    )
  }

  if (type === "courier_assignment") {
    return (
      <Shell
        title="تخصیص پیک به سفارش"
        description="پس از انتخاب پیک و ثبت، وظیفه تخصیص پیک بسته می‌شود و وظیفه تحویل برای پیک ایجاد یا به‌روزرسانی می‌شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        submitLabel="ثبت تخصیص پیک"
      >
        <FormField label="پیک" htmlFor="courierId">
          <Select id="courierId" name="courierId" defaultValue="">
            <option value="">— انتخاب پیک —</option>
            {couriers.map((courier) => (
              <option key={courier.id} value={courier.id}>
                {courier.name} ({courier.email})
              </option>
            ))}
          </Select>
        </FormField>
        <NoteField placeholder="شماره تماس پیک یا زمان تحویل" />
      </Shell>
    )
  }

  if (type === "courier_delivery" || type === "delivery_failure") {
    return (
      <Shell
        title="ثبت تحویل موفق"
        description="تنها تحویل موفق سفارش وظیفه تحویل را می‌بندد. تحویل ناموفق یا استثنا نباید به‌عنوان تحویل موفق ثبت شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        submitLabel="ثبت تحویل موفق"
      >
        <NoteField placeholder="نام دریافت‌کننده، زمان تحویل یا کد تأیید" />
      </Shell>
    )
  }

  if (type === "cod_collection") {
    return (
      <Shell
        title="ثبت وصول وجه COD"
        description="مبلغ از رکورد پرداخت خوانده می‌شود و پس از ثبت وصول، وظیفه به‌صورت خودکار بسته می‌شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        paymentId={paymentId}
        submitLabel="ثبت و تأیید وصول وجه"
      >
        <NoteField placeholder="شماره رسید یا توضیح تحویل وجه" />
      </Shell>
    )
  }

  if (type === "refund_review" && relatedType !== "payment") {
    return (
      <Shell
        title="ثبت بازگشت وجه سفارش"
        description="این عملیات بازگشت وجه پرداخت موفق سفارش را انجام می‌دهد و وظیفه بررسی بازگشت وجه سفارش را می‌بندد."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        submitLabel="ثبت بازگشت وجه"
      >
        <NoteField placeholder="دلیل لغو و بازگشت وجه" />
      </Shell>
    )
  }

  if (type === "inventory_receive" || type === "inventory_receipt") {
    if (pendingReceipts.length === 0) {
      return (
        <p className="rounded-xl border border-border bg-muted/50 p-3 text-[11px] leading-6 text-muted-foreground">
          رسید در انتظار تأییدی برای این موجودی پیدا نشد. اگر وظیفه از رسیدهای
          قدیمی است، پس از تطبیق موجودی آن را با ثبت دلیل ببندید.
        </p>
      )
    }

    const first = pendingReceipts[0]

    return (
      <Shell
        title="ثبت و تأیید دریافت موجودی"
        description="با این عملیات رسید واقعی انبار تأیید می‌شود، موجودی افزایش می‌یابد و وظیفه رسید پس از موفقیت عملیات بسته می‌شود."
        state={state}
        isPending={isPending}
        action={action}
        taskId={taskId}
        receiptId={pendingReceipts.length === 1 ? first.id : null}
        submitLabel="ثبت و تأیید دریافت موجودی"
      >
        {pendingReceipts.length > 1 && (
          <FormField label="رسید در انتظار تأیید" htmlFor="receiptId">
            <Select id="receiptId" name="receiptId" defaultValue={first.id}>
              {pendingReceipts.map((receipt) => (
                <option key={receipt.id} value={receipt.id}>
                  رسید #{receipt.id} — {receipt.quantity} عدد —{" "}
                  {receipt.warehouseName}
                  {receipt.reference ? ` — ${receipt.reference}` : ""}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        {pendingReceipts.length === 1 && (
          <div className="rounded-xl border border-border bg-muted/50 p-3 text-[11px] leading-6 text-muted-foreground">
            رسید #{first.id} — {first.quantity} عدد — {first.warehouseName}
            {first.reference ? ` — ${first.reference}` : ""}
          </div>
        )}

        <NoteField placeholder="شماره رسید فیزیکی یا توضیح تحویل انبار" />
      </Shell>
    )
  }

  return null
}
