import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  Clock3,
  MapPin,
  Package,
  Phone,
  Truck,
  UserRound,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { requirePermission, hasPermission } from "@/app/feature/auth/auth"
import {
  getFulfillmentDetail,
  getFulfillmentFormOptions,
  fulfillmentStatusLabel,
} from "@/app/feature/fulfillment/service"
import { FULFILLMENT_STATUS_META } from "@/app/feature/fulfillment/types"
import {
  FulfillmentAssignForm,
  FulfillmentTransitionForm,
} from "@/app/feature/fulfillment/components/FulfillmentControls"
import {
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function FulfillmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("fulfillment.view")

  const { id } = await params
  const fulfillmentId = Number(id)

  if (!Number.isInteger(fulfillmentId) || fulfillmentId <= 0) {
    notFound()
  }

  const [detail, options] = await Promise.all([
    getFulfillmentDetail(fulfillmentId),
    getFulfillmentFormOptions(),
  ])

  if (!detail) notFound()

  const meta = FULFILLMENT_STATUS_META[detail.status]
  const canAssign = hasPermission(user, "fulfillment.assign")
  const canManage = hasPermission(user, "fulfillment.manage")

  return (
    <div className="space-y-6">
      <PageHeader
        title={`آماده‌سازی #${detail.id}`}
        description={`سفارش #${detail.orderId} — ${detail.customerName}`}
        actions={
          <Link
            href="/admin/fulfillment"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowRight size={15} />
            بازگشت به صف
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span
                  className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-bold ${meta.badge}`}
                >
                  {meta.label}
                </span>

                <p className="mt-2 text-xs text-muted-foreground">
                  آخرین به‌روزرسانی:{" "}
                  {detail.updatedAt
                    ? formatJalaliDateTime(detail.updatedAt)
                    : "—"}
                </p>
              </div>

              <Link
                href={`/admin/orders/${detail.orderId}`}
                className="text-xs font-bold text-primary hover:text-primary-hover"
              >
                مشاهده سفارش #{detail.orderId}
              </Link>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-muted/40 p-3">
                <dt className="text-muted-foreground">انبار</dt>
                <dd className="mt-1 font-bold text-foreground">
                  {detail.warehouseName ?? "تخصیص نیافته"}
                </dd>
              </div>

              <div className="rounded-xl bg-muted/40 p-3">
                <dt className="text-muted-foreground">کارمند آماده‌سازی</dt>
                <dd className="mt-1 font-bold text-foreground">
                  {detail.assignedUserName ?? "تخصیص نیافته"}
                </dd>
              </div>

              <div className="rounded-xl bg-muted/40 p-3">
                <dt className="text-muted-foreground">پیک</dt>
                <dd className="mt-1 font-bold text-foreground">
                  {detail.courierName ?? "تخصیص نیافته"}
                  {detail.courierPhone ? ` — ${detail.courierPhone}` : ""}
                </dd>
              </div>

              <div className="rounded-xl bg-muted/40 p-3">
                <dt className="text-muted-foreground">کد رهگیری</dt>
                <dd className="mt-1 font-mono text-[11px] text-foreground" dir="ltr">
                  {detail.trackingCode ?? "—"}
                </dd>
              </div>
            </dl>

            {detail.failureReason && (
              <p className="mt-3 rounded-xl border border-danger/20 bg-danger-soft p-3 text-xs text-danger-strong">
                دلیل ناموفق: {detail.failureReason}
              </p>
            )}

            {detail.exceptionNote && (
              <p className="mt-3 rounded-xl border border-warning/20 bg-warning-soft p-3 text-xs text-warning-strong">
                یادداشت استثنا: {detail.exceptionNote}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <Package size={17} />
              اقلام سفارش
            </h2>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-right text-xs">
                <thead>
                  <tr className="bg-muted/70 text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">محصول</th>
                    <th className="px-3 py-3 font-semibold">تنوع</th>
                    <th className="px-3 py-3 font-semibold">تعداد</th>
                    <th className="px-3 py-3 font-semibold">قیمت واحد</th>
                    <th className="px-3 py-3 font-semibold">جمع</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((item) => (
                    <tr key={item.id} className="border-t border-border">
                      <td className="px-3 py-3">
                        <p className="font-semibold text-foreground">
                          {item.productName}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground" dir="ltr">
                          {item.productSku}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {item.variantLabel ?? "پایه"}
                      </td>
                      <td className="px-3 py-3 font-bold text-foreground">
                        {formatNumber(item.quantity)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatPrice(item.unitPrice)} تومان
                      </td>
                      <td className="px-3 py-3 font-bold text-foreground">
                        {formatPrice(item.lineTotal)} تومان
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canManage && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">اقدام بعدی</h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                فقط انتقال‌های مجاز این وضعیت نمایش داده می‌شود. تحویل موفق و
                ناموفق نیازمند تأیید هستند.
              </p>

              <div className="mt-4">
                <FulfillmentTransitionForm
                  fulfillmentId={detail.id}
                  allowedTransitions={detail.allowedTransitions}
                />
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <UserRound size={17} />
              مشتری
            </h2>

            <p className="mt-3 text-sm font-bold text-foreground">
              {detail.customerName}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {detail.customerEmail}
            </p>
            {detail.customerPhone && (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground" dir="ltr">
                <Phone size={12} />
                {detail.customerPhone}
              </p>
            )}

            {detail.address && (
              <p className="mt-3 flex items-start gap-1 rounded-xl bg-muted/40 p-3 text-[11px] leading-6 text-muted-foreground">
                <MapPin size={13} className="mt-0.5 shrink-0" />
                {detail.address.city}، {detail.address.street} — کد پستی:{" "}
                {detail.address.postalCode}
              </p>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <span className="rounded-lg bg-muted px-2 py-1.5 text-muted-foreground">
                مبلغ: {formatPrice(detail.total)} تومان
              </span>
              <span className="rounded-lg bg-muted px-2 py-1.5 text-muted-foreground">
                پرداخت: {detail.paymentMethod === "cod" ? "در محل" : "آنلاین"}
              </span>
            </div>
          </div>

          {canAssign && (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <Truck size={17} />
                تخصیص
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                انبار یا پیک را تغییر دهید. انتقال موجودی به انبار انتخاب‌شده
                به‌صورت تراکنشی انجام می‌شود.
              </p>

              <div className="mt-4">
                <FulfillmentAssignForm
                  fulfillmentId={detail.id}
                  options={options}
                  current={{
                    warehouseId: detail.warehouseId,
                    assignedUserId: detail.assignedUserId,
                    courierId: detail.courierId,
                    trackingCode: detail.trackingCode,
                  }}
                />
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <Clock3 size={17} />
              تاریخچه
            </h2>

            <ol className="mt-3 space-y-3">
              {detail.history.map((entry) => (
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
                    {entry.actorName ?? "سیستم"}
                    {entry.note ? ` — ${entry.note}` : ""}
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
        </aside>
      </div>
    </div>
  )
}
