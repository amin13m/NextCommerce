import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, History, ReceiptText, ShieldAlert } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { Card, CardContent } from "@/components/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"

import RefundPaymentButton from "@/app/feature/payment/components/RefundPaymentButton"
import CollectCodPaymentButton from "@/app/feature/payment/components/CollectCodPaymentButton"
import { getAdminPaymentDetail } from "@/app/feature/payment/service"
import { PAYMENT_STATUS_META } from "@/app/feature/payment/types"
import {
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

const providerLabels: Record<string, string> = {
  cod: "پرداخت در محل",
  mock: "درگاه آزمایشی",
}

function parseMetadata(value: string | null): Record<string, unknown> {
  if (!value) return {}

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

export default async function AdminPaymentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("payments.view")
  const canRefund = hasPermission(user, "payments.refund")
  const canCollect = hasPermission(user, "payments.collect")

  const { id } = await params
  const paymentId = Number(id)

  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    notFound()
  }

  const payment = await getAdminPaymentDetail(paymentId)

  if (!payment) {
    notFound()
  }

  const meta = PAYMENT_STATUS_META[payment.status]
  const metadata = parseMetadata(payment.metadata)
  const scenario =
    typeof metadata.scenario === "string" ? metadata.scenario : null
  const description =
    typeof metadata.description === "string" ? metadata.description : null

  return (
    <div className="space-y-6">
      <PageHeader
        title={`پرداخت #PAY-${payment.id}`}
        description={`ثبت شده در ${formatJalaliDateTime(payment.createdAt)}`}
        actions={
          <Link
            href="/admin/payments"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          >
            بازگشت به پرداخت‌ها
            <ArrowRight size={15} />
          </Link>
        }
      />

      <div className="rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning-strong">
        <span className="inline-flex items-center gap-2 font-bold">
          <ShieldAlert size={15} />
          محیط آزمایشی
        </span>
        <p className="mt-1 leading-6">
          این تراکنش در درگاه شبیه‌سازی‌شده ثبت شده است. بازگشت وجه نیز
          شبیه‌سازی‌شده است و هیچ مبلغ واقعی جابه‌جا نمی‌شود.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-bold">
                <ReceiptText size={18} className="text-primary" />
                مشخصات تراکنش
              </span>

              <span
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${meta.className}`}
              >
                {meta.label}
              </span>
            </div>

            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">مبلغ پرداخت</dt>
                <dd className="mt-1 text-sm font-bold">
                  {formatPrice(payment.amount)} تومان
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">درگاه</dt>
                <dd className="mt-1 font-semibold">
                  {providerLabels[payment.gateway] ?? payment.gateway}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">سفارش</dt>
                <dd className="mt-1">
                  <Link
                    href={`/admin/orders/${payment.orderId}`}
                    className="font-bold text-primary hover:text-primary-hover"
                  >
                    #ORD-{payment.orderId}
                  </Link>
                  <span className="mr-2 text-muted-foreground">
                    ({formatPrice(payment.orderTotal)} تومان)
                  </span>
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">وضعیت سفارش</dt>
                <dd className="mt-1 font-semibold">{payment.orderStatus}</dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">شناسه مرجع</dt>
                <dd
                  className="mt-1 break-all font-mono text-[11px]"
                  dir="ltr"
                >
                  {payment.authority ?? "—"}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">شناسه تراکنش</dt>
                <dd
                  className="mt-1 break-all font-mono text-[11px]"
                  dir="ltr"
                >
                  {payment.transactionId ?? "—"}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">کد پاسخ درگاه</dt>
                <dd className="mt-1 font-mono text-xs" dir="ltr">
                  {payment.responseCode ?? "—"}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">سناریوی آزمایشی</dt>
                <dd className="mt-1 font-semibold" dir="ltr">
                  {scenario ?? "—"}
                </dd>
              </div>

              {description && (
                <div className="rounded-xl border border-border bg-muted/30 p-3 sm:col-span-2">
                  <dt className="text-muted-foreground">شرح</dt>
                  <dd className="mt-1 font-semibold">{description}</dd>
                </div>
              )}

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">انقضای نشست</dt>
                <dd className="mt-1">
                  {payment.expiresAt
                    ? formatJalaliDateTime(payment.expiresAt)
                    : "—"}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">زمان تأیید</dt>
                <dd className="mt-1">
                  {payment.verifiedAt
                    ? formatJalaliDateTime(payment.verifiedAt)
                    : "—"}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">زمان بازگشت وجه</dt>
                <dd className="mt-1">
                  {payment.refundedAt
                    ? formatJalaliDateTime(payment.refundedAt)
                    : "—"}
                </dd>
              </div>

              {payment.gateway === "cod" && (
                <>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <dt className="text-muted-foreground">
                      زمان دریافت وجه
                    </dt>
                    <dd className="mt-1">
                      {payment.collectedAt
                        ? formatJalaliDateTime(payment.collectedAt)
                        : "دریافت نشده"}
                    </dd>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <dt className="text-muted-foreground">
                      ثبت‌کننده دریافت
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {payment.collectedByName ?? "—"}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            {canRefund &&
              payment.status === "success" &&
              payment.gateway !== "cod" && (
              <div className="border-t border-border pt-4">
                <RefundPaymentButton paymentId={payment.id} />
              </div>
            )}

            {canCollect &&
              payment.gateway === "cod" &&
              payment.status === "pending" &&
              payment.orderStatus === "delivered" && (
                <div className="border-t border-border pt-4">
                  <CollectCodPaymentButton
                    paymentId={payment.id}
                    amountLabel={formatPrice(payment.amount)}
                  />
                </div>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <p className="text-sm font-bold">مشتری</p>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">نام</dt>
                <dd className="font-semibold">{payment.customerName}</dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">ایمیل</dt>
                <dd className="break-all text-left" dir="ltr">
                  {payment.customerEmail}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">شناسه مشتری</dt>
                <dd>
                  <Link
                    href={`/admin/customers/${payment.customerId}`}
                    className="font-bold text-primary hover:text-primary-hover"
                  >
                    #{formatNumber(payment.customerId)}
                  </Link>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            <History size={18} className="text-primary" />
            تاریخچه بررسی و تأیید
          </span>

          {payment.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              رویدادی برای این پرداخت ثبت نشده است.
            </p>
          ) : (
            <ol className="space-y-3">
              {payment.events.map((event) => (
                <li
                  key={event.id}
                  className="rounded-xl border border-border bg-muted/20 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold" dir="ltr">
                      {event.type}
                    </span>

                    <time className="text-[11px] text-muted-foreground">
                      {formatJalaliDateTime(event.createdAt)}
                    </time>
                  </div>

                  {event.message && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {event.message}
                    </p>
                  )}

                  {event.responseCode && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      کد پاسخ:{" "}
                      <span className="font-mono" dir="ltr">
                        {event.responseCode}
                      </span>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
