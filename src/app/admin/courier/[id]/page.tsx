import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Truck,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import {
  getCourierShipmentDetail,
  fulfillmentStatusLabel,
} from "@/app/feature/fulfillment/service"
import { FULFILLMENT_STATUS_META } from "@/app/feature/fulfillment/types"
import { CourierTransitionForm } from "@/app/feature/fulfillment/components/CourierControls"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function CourierShipmentPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("courier.view")

  const { id } = await params
  const shipmentId = Number(id)

  if (!Number.isInteger(shipmentId) || shipmentId <= 0) notFound()

  const shipment = await getCourierShipmentDetail(shipmentId, user.id)

  if (!shipment) notFound()

  const meta = FULFILLMENT_STATUS_META[shipment.status]
  const canUpdate = hasPermission(user, "courier.update")

  return (
    <div className="space-y-6">
      <PageHeader
        title={`مرسوله #${shipment.id}`}
        description={`سفارش #${shipment.orderId} — ${shipment.customerName}`}
        actions={
          <Link
            href="/admin/courier"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowRight size={15} />
            بازگشت به مرسولات
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <span
              className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-bold ${meta.badge}`}
            >
              {meta.label}
            </span>

            <div className="mt-4 space-y-3">
              <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Truck size={16} />
                {shipment.customerName}
              </p>

              {shipment.customerPhone && (
                <a
                  href={`tel:${shipment.customerPhone}`}
                  className="flex items-center gap-2 text-xs font-semibold text-primary"
                  dir="ltr"
                >
                  <Phone size={14} />
                  {shipment.customerPhone}
                </a>
              )}

              {shipment.address && (
                <p className="flex items-start gap-2 rounded-xl bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
                  <MapPin size={14} className="mt-0.5 shrink-0" />
                  {shipment.address.city}، {shipment.address.street} — کد پستی:{" "}
                  {shipment.address.postalCode}
                </p>
              )}

              {shipment.trackingCode && (
                <p className="text-[11px] text-muted-foreground">
                  کد رهگیری:{" "}
                  <span className="font-mono" dir="ltr">
                    {shipment.trackingCode}
                  </span>
                </p>
              )}
            </div>

            {shipment.failureReason && (
              <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft p-3 text-xs text-danger-strong">
                دلیل ناموفق: {shipment.failureReason}
              </p>
            )}

            {shipment.proofOfDelivery && (
              <p className="mt-3 rounded-xl border border-success/20 bg-success-soft p-3 text-xs text-success-strong">
                مدرک تحویل: {shipment.proofOfDelivery}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <Package size={17} />
              اقلام مرسوله
            </h2>

            <ul className="mt-3 divide-y divide-border">
              {shipment.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <span className="text-foreground">
                    {item.productName}
                    {item.variantLabel ? ` — ${item.variantLabel}` : ""}
                  </span>
                  <span className="font-bold text-foreground">
                    {formatNumber(item.quantity)} عدد
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {canUpdate && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <ShieldCheck size={17} />
                ثبت وضعیت تحویل
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                فقط انتقال‌های مجاز پیک فعال است. برای تحویل ناموفق ثبت دلیل
                الزامی است.
              </p>

              <div className="mt-4">
                <CourierTransitionForm
                  fulfillmentId={shipment.id}
                  allowedTransitions={shipment.allowedTransitions}
                />
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">تاریخچه وضعیت</h2>

            <ol className="mt-3 space-y-3">
              {shipment.history.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-border bg-muted/30 p-3 text-[11px]"
                >
                  <p className="font-bold text-foreground">
                    {entry.toStatus
                      ? fulfillmentStatusLabel(entry.toStatus)
                      : entry.eventType}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {entry.note ?? "—"}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    {entry.createdAt
                      ? formatJalaliDateTime(entry.createdAt)
                      : "—"}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-border bg-muted/30 p-4 text-[11px] leading-6 text-muted-foreground">
            اطلاعات مشتری در این صفحه به حداقل لازم برای تحویل محدود شده است.
            قیمت اقلام، اطلاعات پرداخت و تنظیمات فروشگاه برای پیک نمایش داده
            نمی‌شود.
          </div>
        </aside>
      </div>
    </div>
  )
}
