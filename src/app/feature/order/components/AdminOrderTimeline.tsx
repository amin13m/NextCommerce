import type { ReactNode } from "react"

import {
  Check,
  History,
  PackageCheck,
  PackageX,
} from "lucide-react"

import CollectCodPaymentButton from "@/app/feature/payment/components/CollectCodPaymentButton"
import { formatJalaliDateTime, formatPrice } from "@/lib/format"

import type { AdminOrderDetail, OrderStatus } from "../types"
import AdminTimelineAction from "./AdminTimelineAction"

type TimelineStepKey =
  | "placed"
  | "payment"
  | "processing"
  | "shipped"
  | "collected"
  | "delivered"

interface TimelineStep {
  key: TimelineStepKey
  label: string
  shortHint: string
  actionHint: string
  completed: boolean
  completedAt: Date | null
  actor: string | null
}

function statusHistoryEntry(
  order: AdminOrderDetail,
  status: OrderStatus
) {
  return order.statusHistory.find(
    (entry) =>
      entry.eventType === "status_change" && entry.toStatus === status
  )
}

/**
 * Builds the admin-facing workflow from the existing order, payment and
 * history data. Completion is derived from history first (so canceled orders
 * still show what was completed) and falls back to the current status for
 * legacy orders that predate the timeline.
 */
export default function AdminOrderTimeline({
  order,
  canCollectCod,
}: {
  order: AdminOrderDetail
  canCollectCod: boolean
}) {
  const paymentHistory = statusHistoryEntry(order, "paid")
  const processingHistory = statusHistoryEntry(order, "processing")
  const shippedHistory = statusHistoryEntry(order, "shipped")
  const deliveredHistory = statusHistoryEntry(order, "delivered")

  const paymentConfirmed =
    order.paymentStatus === "success" ||
    !!paymentHistory ||
    ["paid", "processing", "shipped", "delivered"].includes(order.status)

  const processingDone =
    !!processingHistory ||
    ["processing", "shipped", "delivered"].includes(order.status)

  const shippedDone =
    !!shippedHistory || ["shipped", "delivered"].includes(order.status)

  const deliveredDone =
    !!deliveredHistory || order.status === "delivered"

  const collectedDone = !!order.paymentCollectedAt

  const placedStep: TimelineStep = {
    key: "placed",
    label: "ثبت سفارش",
    shortHint: "توسط مشتری",
    actionHint: "سفارش توسط مشتری ثبت شده است.",
    completed: true,
    completedAt: order.createdAt,
    actor: order.customerName,
  }

  const paymentStep: TimelineStep = {
    key: "payment",
    label: "تأیید پرداخت",
    shortHint: "توسط درگاه",
    actionHint:
      "تأیید پرداخت آنلاین توسط درگاه انجام می‌شود؛ مدیر در این مرحله اقدامی ندارد.",
    completed: paymentConfirmed,
    completedAt: paymentHistory?.createdAt ?? null,
    actor: paymentConfirmed
      ? paymentHistory?.changedByName ?? "درگاه پرداخت"
      : null,
  }

  const processingStep: TimelineStep = {
    key: "processing",
    label: "پردازش",
    shortHint: "آماده‌سازی سفارش",
    actionHint:
      order.paymentMethod === "cod"
        ? "با تأیید شما، سفارش وارد مرحله آماده‌سازی می‌شود."
        : "با تأیید شما، آماده‌سازی سفارش پس از پرداخت آغاز می‌شود.",
    completed: processingDone,
    completedAt: processingHistory?.createdAt ?? null,
    actor: processingHistory?.changedByName ?? null,
  }

  const shippedStep: TimelineStep = {
    key: "shipped",
    label: "ارسال",
    shortHint: "تحویل به پست/پیک",
    actionHint:
      "با ثبت ارسال، سفارش به پست یا پیک تحویل داده می‌شود.",
    completed: shippedDone,
    completedAt: shippedHistory?.createdAt ?? null,
    actor: shippedHistory?.changedByName ?? null,
  }

  const collectedStep: TimelineStep = {
    key: "collected",
    label: "دریافت وجه",
    shortHint: "ثبت دریافت نقدی",
    actionHint:
      "دریافت نقدی از مشتری را ثبت کنید؛ این اقدام مستقل از تحویل و تأیید دریافت مشتری است.",
    completed: collectedDone,
    completedAt: order.paymentCollectedAt,
    actor:
      order.codPayment?.collectedByName ??
      order.payments.find((payment) => payment.collectedAt)
        ?.collectedByName ??
      null,
  }

  const deliveredStep: TimelineStep = {
    key: "delivered",
    label: "تحویل",
    shortHint: "تحویل به مشتری",
    actionHint:
      "تحویل نهایی به مشتری را ثبت کنید؛ این اقدام به‌معنای تأیید دریافت توسط مشتری نیست.",
    completed: deliveredDone,
    completedAt: deliveredHistory?.createdAt ?? null,
    actor: deliveredHistory?.changedByName ?? null,
  }

  const steps =
    order.paymentMethod === "cod"
      ? [
          placedStep,
          processingStep,
          shippedStep,
          collectedStep,
          deliveredStep,
        ]
      : [
          placedStep,
          paymentStep,
          processingStep,
          shippedStep,
          deliveredStep,
        ]

  const currentIndex =
    order.status === "canceled"
      ? -1
      : steps.findIndex((step) => !step.completed)

  const currentStep =
    currentIndex >= 0 ? steps[currentIndex] : null

  let currentAction: ReactNode = null

  if (currentStep) {
    if (
      currentStep.key === "processing" &&
      order.allowedTransitions.includes("processing")
    ) {
      currentAction = (
        <AdminTimelineAction
          orderId={order.id}
          status="processing"
          label="تأیید و شروع پردازش"
        />
      )
    } else if (
      currentStep.key === "shipped" &&
      order.allowedTransitions.includes("shipped")
    ) {
      currentAction = (
        <AdminTimelineAction
          orderId={order.id}
          status="shipped"
          label="ثبت ارسال"
        />
      )
    } else if (
      currentStep.key === "delivered" &&
      order.allowedTransitions.includes("delivered")
    ) {
      currentAction = (
        <AdminTimelineAction
          orderId={order.id}
          status="delivered"
          label="ثبت تحویل"
          confirmMessage="ثبت تحویل سفارش انجام شود؟ این رویداد به‌معنای تأیید دریافت توسط مشتری نیست و دریافت وجه COD همچنان جداست."
        />
      )
    } else if (
      currentStep.key === "collected" &&
      canCollectCod &&
      order.codPayment
    ) {
      currentAction = (
        <CollectCodPaymentButton
          paymentId={order.codPayment.id}
          amountLabel={formatPrice(order.codPayment.amount)}
        />
      )
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border p-5">
        <History size={18} className="text-primary" />
        <div>
          <h2 className="font-bold text-foreground">گردش کار سفارش</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            مراحل انجام‌شده، مرحله فعلی و اقدام موردنیاز مدیر
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5">
        {order.status === "canceled" && (
          <div className="flex items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger-strong">
            <PackageX className="h-5 w-5 shrink-0" />
            این سفارش لغو شده است؛ مراحل انجام‌شده پیش از لغو در ادامه نمایش
            داده می‌شود.
          </div>
        )}

        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-[820px] items-start">
            {steps.map((step, index) => {
              const done = step.completed
              const active = index === currentIndex

              return (
                <div
                  key={step.key}
                  className="flex flex-1 flex-col items-center gap-2 text-center"
                >
                  <div className="flex w-full items-center">
                    <div
                      className={
                        index === 0
                          ? "h-0 flex-1"
                          : done || active
                            ? "h-0.5 flex-1 bg-primary"
                            : "h-0.5 flex-1 bg-border"
                      }
                    />

                    <span
                      className={
                        done
                          ? "flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground"
                          : active
                            ? "flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-card"
                            : "flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"
                      }
                    >
                      {done ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <span className="text-xs">{index + 1}</span>
                      )}
                    </span>

                    <div
                      className={
                        index === steps.length - 1
                          ? "h-0 flex-1"
                          : done
                            ? "h-0.5 flex-1 bg-primary"
                            : "h-0.5 flex-1 bg-border"
                      }
                    />
                  </div>

                  <p
                    className={
                      active
                        ? "text-xs font-semibold text-primary"
                        : done
                          ? "text-xs font-semibold text-foreground"
                          : "text-xs text-muted-foreground"
                    }
                  >
                    {step.label}
                  </p>

                  <p className="text-[10px] leading-4 text-muted-foreground">
                    {step.shortHint}
                  </p>

                  {step.completedAt && (
                    <p className="text-[10px] leading-4 text-muted-foreground">
                      {formatJalaliDateTime(step.completedAt)}
                    </p>
                  )}

                  {step.actor && (
                    <p className="text-[10px] leading-4 text-muted-foreground">
                      {step.actor}
                    </p>
                  )}

                  {active && (
                    <p className="text-[10px] font-semibold text-primary">
                      اقدام فعلی
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {currentStep && (
          <div className="rounded-xl border border-primary/20 bg-primary-soft/40 p-4">
            <p className="text-xs font-bold text-primary-strong">
              اقدام فعلی: {currentStep.label}
            </p>
            <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
              {currentStep.actionHint}
            </p>

            {currentAction ? (
              <div className="mt-4">{currentAction}</div>
            ) : (
              <p className="mt-3 inline-flex rounded-lg bg-muted px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                {currentStep.key === "payment"
                  ? "در انتظار تأیید پرداخت توسط درگاه"
                  : "در این مرحله اقدام مدیر لازم نیست"}
              </p>
            )}
          </div>
        )}

        {!currentStep && order.status !== "canceled" && (
          <div className="flex items-center gap-2 rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-xs text-success-strong">
            <PackageCheck className="h-5 w-5 shrink-0" />
            همه مراحل این سفارش تکمیل شده است.
          </div>
        )}

        {order.customerConfirmedAt && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-xs text-success-strong">
            <PackageCheck className="h-5 w-5 shrink-0" />
            <span>
              تأیید دریافت مشتری (رویداد جداگانه):{" "}
              {formatJalaliDateTime(order.customerConfirmedAt)}
              {order.customerConfirmedByName
                ? ` — ${order.customerConfirmedByName}`
                : ""}
            </span>
          </div>
        )}
      </div>
    </section>
  )
}
