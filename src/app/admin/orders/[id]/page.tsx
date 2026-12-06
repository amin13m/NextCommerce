import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  CreditCard,
  HandCoins,
  History,
  MapPin,
  Package,
  PackageCheck,
  ShieldCheck,
  UserRound,
  Wallet,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { hasAnyPermission, hasPermission, requirePermission } from "@/app/feature/auth/auth"

import { getAdminOrderDetail } from "@/app/feature/order/service"
import { permittedOrderTransitions } from "@/app/feature/order/permissions"
import { ORDER_STATUS_META } from "@/app/feature/order/types"
import AdminOrderTimeline from "@/app/feature/order/components/AdminOrderTimeline"
import OrderStatusForm from "@/app/feature/order/components/OrderStatusForm"
import {
  formatJalali,
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

const paymentLabels: Record<
  string,
  { label: string; className: string }
> = {
  success: {
    label: "موفق",
    className: "bg-success-soft text-success-strong",
  },
  pending: {
    label: "در انتظار",
    className: "bg-warning-soft text-warning-strong",
  },
  failed: {
    label: "ناموفق",
    className: "bg-danger-soft text-danger-strong",
  },
  canceled: {
    label: "لغو شده",
    className: "bg-muted text-muted-foreground",
  },
  expired: {
    label: "منقضی",
    className: "bg-warning-soft text-warning-strong",
  },
  refunded: {
    label: "بازگشت وجه",
    className: "bg-info-soft text-info-strong",
  },
}

const auditLabels: Record<string, string> = {
  ORDER_STATUS_CHANGED: "تغییر وضعیت سفارش",
  ORDER_CANCELED: "لغو سفارش",
  COD_PAYMENT_COLLECTED: "ثبت دریافت وجه در محل",
  PAYMENT_REFUNDED: "بازگشت وجه پرداخت",
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("orders.view")

  const { id } = await params
  const orderId = Number(id)

  if (!Number.isInteger(orderId) || orderId <= 0) {
    notFound()
  }

  const order = await getAdminOrderDetail(orderId)

  if (!order) {
    notFound()
  }

  const meta = ORDER_STATUS_META[order.status]
  const payment = order.paymentStatus
    ? paymentLabels[order.paymentStatus]
    : null
  const methodLabel =
    order.paymentMethod === "cod"
      ? "پرداخت در محل"
      : "پرداخت آنلاین"

  const canViewFulfillment = hasPermission(user, "fulfillment.view")

  /*
   * Only offer transitions the actor may actually record. The requirement is
   * the same one the server action enforces (`orderStatusRequirement`).
   */
  const statusTransitions = permittedOrderTransitions(
    order.allowedTransitions,
    (permissions) => hasAnyPermission(user, permissions)
  )

  const canCollectCod =
    hasPermission(user, "payments.collect") &&
    order.paymentMethod === "cod" &&
    !!order.codPayment &&
    (order.status === "shipped" || order.status === "delivered") &&
    !order.paymentCollectedAt

  return (
    <div className="space-y-6">
      <PageHeader
        title={`سفارش #ORD-${order.id}`}
        description={`ثبت شده در ${formatJalaliDateTime(order.createdAt)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canViewFulfillment && (
              <Link
                href={`/admin/fulfillment?status=all&search=${order.id}`}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
              >
                <PackageCheck size={15} />
                آماده‌سازی سفارش
              </Link>
            )}

            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              بازگشت به سفارش‌ها
              <ArrowRight size={15} />
            </Link>
          </div>
        }
      />

      <AdminOrderTimeline
        order={{ ...order, allowedTransitions: statusTransitions }}
        canCollectCod={canCollectCod}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b border-border p-5">
              <Package size={18} className="text-primary" />
              <h2 className="font-bold text-foreground">اقلام سفارش</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-right">
                <thead>
                  <tr className="bg-muted/70 text-xs text-muted-foreground">
                    <th className="px-5 py-4 font-semibold">محصول</th>
                    <th className="px-5 py-4 font-semibold">SKU</th>
                    <th className="px-5 py-4 font-semibold">تعداد</th>
                    <th className="px-5 py-4 font-semibold">قیمت واحد</th>
                    <th className="px-5 py-4 font-semibold">جمع</th>
                  </tr>
                </thead>

                <tbody>
                  {order.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-xs text-muted-foreground"
                      >
                        قلمی برای این سفارش ثبت نشده است.
                      </td>
                    </tr>
                  )}

                  {order.items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/products/${item.productId}/edit`}
                          className="font-semibold text-primary hover:text-primary-hover"
                        >
                          {item.productName}
                        </Link>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {item.productSku}
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatNumber(item.quantity)}
                      </td>

                      <td className="px-5 py-4 text-foreground">
                        {formatPrice(item.unitPrice)}
                      </td>

                      <td className="px-5 py-4 font-bold text-foreground">
                        {formatPrice(item.lineTotal)}
                        <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                          تومان
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-4">
              <span className="text-xs font-semibold text-muted-foreground">
                مبلغ کل سفارش
              </span>

              <span className="text-sm font-bold text-foreground">
                {formatPrice(order.total)}
                <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                  تومان
                </span>
              </span>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b border-border p-5">
              <CreditCard size={18} className="text-primary" />
              <h2 className="font-bold text-foreground">تراکنش‌ها</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-right">
                <thead>
                  <tr className="bg-muted/70 text-xs text-muted-foreground">
                    <th className="px-5 py-4 font-semibold">شناسه</th>
                    <th className="px-5 py-4 font-semibold">درگاه</th>
                    <th className="px-5 py-4 font-semibold">مبلغ</th>
                    <th className="px-5 py-4 font-semibold">وضعیت</th>
                    <th className="px-5 py-4 font-semibold">دریافت وجه</th>
                  </tr>
                </thead>

                <tbody>
                  {order.payments.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-xs text-muted-foreground"
                      >
                        تراکنشی برای این سفارش ثبت نشده است.
                      </td>
                    </tr>
                  )}

                  {order.payments.map((item) => {
                    const status = item.status
                      ? (paymentLabels[item.status] ?? {
                          label: item.status,
                          className:
                            "bg-muted text-muted-foreground",
                        })
                      : {
                          label: "نامشخص",
                          className: "bg-muted text-muted-foreground",
                        }

                    return (
                      <tr
                        key={item.id}
                        className="border-t border-border text-xs"
                      >
                        <td className="px-5 py-4 font-semibold text-foreground">
                          #{item.id}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {item.gateway === "cod"
                            ? "پرداخت در محل"
                            : item.gateway}
                        </td>
                        <td className="px-5 py-4 text-foreground">
                          {formatPrice(item.amount)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-lg px-2.5 py-1.5 font-semibold ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {item.collectedAt ? (
                            <div className="space-y-1">
                              <p className="font-semibold text-success-strong">
                                {formatJalaliDateTime(item.collectedAt)}
                              </p>
                              <p className="text-[10px]">
                                {item.collectedByName ?? "—"}
                              </p>
                            </div>
                          ) : (
                            "دریافت نشده"
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <History size={18} className="text-primary" />
              <h2 className="font-bold text-foreground">تاریخچه سفارش</h2>
            </div>

            <ol className="mt-5 space-y-4">
              <li className="flex gap-3">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />

                <div>
                  <p className="text-xs font-bold text-foreground">
                    ایجاد سفارش
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatJalaliDateTime(order.createdAt)}
                  </p>
                </div>
              </li>

              {order.statusHistory.map((entry) => (
                <li key={entry.id} className="flex gap-3">
                  <span
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                      entry.eventType === "customer_confirmation"
                        ? "bg-success"
                        : "bg-border-strong"
                    }`}
                  />

                  <div>
                    <p className="text-xs font-bold text-foreground">
                      {entry.eventType === "customer_confirmation"
                        ? "تأیید دریافت توسط مشتری"
                        : ORDER_STATUS_META[entry.toStatus].label}
                    </p>

                    {entry.note && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {entry.note}
                      </p>
                    )}

                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {entry.changedByName ?? "سیستم"} —{" "}
                      {formatJalaliDateTime(entry.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-primary" />
              <h2 className="font-bold text-foreground">
                سابقه حسابرسی مدیران
              </h2>
            </div>

            {order.auditTrail.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                هنوز رویداد مدیریتی برای این سفارش ثبت نشده است.
              </p>
            ) : (
              <ol className="mt-5 space-y-4">
                {order.auditTrail.map((entry) => (
                  <li key={entry.id} className="flex gap-3">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-border-strong" />

                    <div>
                      <p className="text-xs font-bold text-foreground">
                        {auditLabels[entry.action] ?? entry.action}
                      </p>
                      {entry.description && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {entry.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {entry.adminName ?? "سیستم"} —{" "}
                        {formatJalaliDateTime(entry.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-foreground">خلاصه سفارش</h2>

              <span
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${meta.badge}`}
              >
                {meta.label}
              </span>
            </div>

            <dl className="mt-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">مبلغ سفارش</dt>
                <dd className="font-bold text-foreground">
                  {formatPrice(order.total)} تومان
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">تعداد اقلام</dt>
                <dd className="font-bold text-foreground">
                  {formatNumber(order.itemCount)} عدد
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <Wallet size={14} />
                  روش پرداخت
                </dt>
                <dd className="font-semibold text-foreground">
                  {methodLabel}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">وضعیت پرداخت</dt>
                <dd>
                  {payment ? (
                    <span
                      className={`rounded-lg px-2 py-1 font-semibold ${payment.className}`}
                    >
                      {payment.label}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">وضعیت ارسال</dt>
                <dd className="font-semibold text-foreground">
                  {ORDER_STATUS_META[order.status].label}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1 text-muted-foreground">
                  <PackageCheck size={14} />
                  تأیید دریافت
                </dt>
                <dd className="text-left font-semibold text-foreground">
                  {order.customerConfirmedAt
                    ? formatJalaliDateTime(order.customerConfirmedAt)
                    : "ثبت نشده"}
                  {order.customerConfirmedByName && (
                    <span className="block text-[10px] font-normal text-muted-foreground">
                      {order.customerConfirmedByName}
                    </span>
                  )}
                </dd>
              </div>

              {order.paymentMethod === "cod" && (
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1 text-muted-foreground">
                    <HandCoins size={14} />
                    دریافت وجه COD
                  </dt>
                  <dd className="text-left font-semibold text-foreground">
                    {order.paymentCollectedAt ? (
                      <>
                        {formatJalaliDateTime(
                          order.paymentCollectedAt
                        )}
                        <span className="block text-[10px] font-normal text-success-strong">
                          دریافت شده
                        </span>
                      </>
                    ) : (
                      <span className="text-warning-strong">
                        در انتظار دریافت
                      </span>
                    )}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">تاریخ ثبت</dt>
                <dd className="font-semibold text-foreground">
                  {formatJalali(order.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-primary" />
              <h2 className="font-bold text-foreground">مشتری</h2>
            </div>

            <div className="mt-4 space-y-1">
              <Link
                href={`/admin/customers/${order.customerId}`}
                className="text-sm font-bold text-primary hover:text-primary-hover"
              >
                {order.customerName}
              </Link>

              <p className="text-xs text-muted-foreground">
                {order.customerEmail}
              </p>

              {order.customerPhone && (
                <p
                  className="text-xs text-muted-foreground"
                  dir="ltr"
                >
                  {order.customerPhone}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-start gap-2 border-t border-border pt-4">
              <MapPin
                size={16}
                className="mt-0.5 shrink-0 text-muted-foreground"
              />

              {order.address ? (
                <address className="text-xs not-italic leading-6 text-muted-foreground">
                  {order.address.city}
                  <br />
                  {order.address.street}
                  <br />
                  کد پستی: {order.address.postalCode}
                </address>
              ) : (
                <p className="text-xs text-muted-foreground">
                  آدرسی برای این سفارش ثبت نشده است.
                </p>
              )}
            </div>
          </section>

          {statusTransitions.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">تغییر وضعیت</h2>

              <p className="mt-1 text-xs text-muted-foreground">
                فقط گذارهای مجاز در چرخه سفارش قابل انتخاب است. سفارش آنلاین
                پرداخت‌نشده را ابتدا باید از درگاه تکمیل یا لغو کرد.
              </p>

              <div className="mt-5">
                <OrderStatusForm
                  orderId={order.id}
                  allowedTransitions={statusTransitions}
                />
              </div>
            </section>
          )}

        </div>
      </div>
    </div>
  )
}
