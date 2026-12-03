import Link from "next/link"
import {
  ArrowRight,
  Check,
  CreditCard,
  History,
  MapPin,
  PackageCheck,
  PackageX,
  Wallet,
} from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"

import type { CustomerOrderDetail, OrderStatus } from "../types"
import { ORDER_STATUS_META } from "../types"
import { formatOrderDate, formatOrderNumber } from "../utils"
import OrderStatusBadge from "./OrderStatusBadge"
import CancelOrderButton from "./CancelOrderButton"
import ConfirmReceiptButton from "./ConfirmReceiptButton"

interface CustomerOrderDetailViewProps {
  order: CustomerOrderDetail
}

const TIMELINE: OrderStatus[] = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
]

function paymentLabel(status: CustomerOrderDetail["paymentStatus"]) {
  if (status === "success") return "پرداخت موفق"
  if (status === "failed") return "پرداخت ناموفق"
  if (status === "pending") return "در انتظار پرداخت"
  if (status === "canceled") return "پرداخت لغو شده"
  if (status === "expired") return "نشست منقضی شده"
  if (status === "refunded") return "بازگشت وجه شده"
  return "بدون پرداخت"
}

function methodLabel(method: CustomerOrderDetail["paymentMethod"]) {
  return method === "cod" ? "پرداخت در محل" : "پرداخت آنلاین"
}

export default function CustomerOrderDetailView({
  order,
}: CustomerOrderDetailViewProps) {
  // A COD order is never marked paid before delivery, so the online `paid`
  // step would be misleading. It goes straight from pending to processing.
  const timeline =
    order.paymentMethod === "cod"
      ? TIMELINE.filter((status) => status !== "paid")
      : TIMELINE

  const displayStatus =
    order.paymentMethod === "cod" && order.status === "paid"
      ? "processing"
      : order.status

  const currentIndex =
    displayStatus === "canceled" ? -1 : timeline.indexOf(displayStatus)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/orders">
            <ArrowRight className="h-4 w-4" />
            بازگشت به سفارش‌ها
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />

          {order.canPayOnline && order.paymentReference && (
            <Button asChild size="sm">
              <Link
                href={`/payment/mock/${encodeURIComponent(order.paymentReference)}`}
              >
                <CreditCard className="h-4 w-4" />
                ادامه پرداخت
              </Link>
            </Button>
          )}

          {order.canCancel && <CancelOrderButton orderId={order.id} />}

          {order.canConfirmReceipt && (
            <ConfirmReceiptButton orderId={order.id} />
          )}
        </div>
      </div>

      {order.customerConfirmedAt && (
        <div className="flex items-center gap-3 rounded-xl border border-success/20 bg-success-soft px-4 py-3 text-sm text-success-strong">
          <PackageCheck className="h-5 w-5 shrink-0" />
          دریافت این سفارش در {formatOrderDate(order.customerConfirmedAt)}{" "}
          تأیید شده است.
        </div>
      )}

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">
                سفارش {formatOrderNumber(order.id)}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                ثبت‌شده در {formatOrderDate(order.createdAt)}
              </p>
            </div>

            <div className="flex flex-col items-start gap-1 text-sm text-muted-foreground sm:items-end">
              <span className="flex items-center gap-2">
                <Wallet className="h-4 w-4" />
                {paymentLabel(order.paymentStatus)}
              </span>
              <span className="text-xs">{methodLabel(order.paymentMethod)}</span>
            </div>
          </div>

          {order.status === "canceled" ? (
            <div className="flex items-center gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger-strong">
              <PackageX className="h-5 w-5 shrink-0" />
              این سفارش لغو شده است.
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[620px] items-start">
                {timeline.map((status, index) => {
                  const done = index <= currentIndex
                  const active = index === currentIndex

                  return (
                    <div
                      key={status}
                      className="flex flex-1 flex-col items-center gap-2 text-center"
                    >
                      <div className="flex w-full items-center">
                        <div
                          className={
                            index === 0
                              ? "h-0 flex-1"
                              : done && index <= currentIndex
                                ? "h-0.5 flex-1 bg-primary"
                                : "h-0.5 flex-1 bg-border"
                          }
                        />

                        <span
                          className={
                            done
                              ? "flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground"
                              : "flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"
                          }
                        >
                          {index < currentIndex ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <span className="text-xs">{index + 1}</span>
                          )}
                        </span>

                        <div
                          className={
                            index === timeline.length - 1
                              ? "h-0 flex-1"
                              : index < currentIndex
                                ? "h-0.5 flex-1 bg-primary"
                                : "h-0.5 flex-1 bg-border"
                          }
                        />
                      </div>

                      <p
                        className={
                          active
                            ? "text-xs font-semibold text-primary"
                            : "text-xs text-muted-foreground"
                        }
                      >
                        {ORDER_STATUS_META[status].label}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-lg font-bold">اقلام سفارش</h2>

            <div className="divide-y divide-border">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="font-medium transition hover:text-primary"
                    >
                      {item.productName}
                    </Link>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.quantity.toLocaleString("fa-IR")} ×{" "}
                      {formatPrice(item.unitPrice)} تومان
                    </p>
                  </div>

                  <p className="font-semibold">
                    {formatPrice(item.lineTotal)} تومان
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4 text-base font-bold">
              <span>مبلغ کل</span>
              <span className="text-primary">
                {formatPrice(order.total)} تومان
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              <h2 className="font-bold">آدرس تحویل</h2>
            </div>

            {order.address ? (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">{order.address.city}</p>
                <p className="text-muted-foreground">{order.address.street}</p>
                <p className="text-xs text-muted-foreground" dir="ltr">
                  {order.address.postalCode}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                آدرس این سفارش در دسترس نیست.
              </p>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">روش پرداخت:</span>
              <span className="font-medium">{methodLabel(order.paymentMethod)}</span>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">وضعیت پرداخت:</span>
              <Badge
                variant={
                  order.paymentStatus === "success"
                    ? "success"
                    : order.paymentStatus === "failed"
                      ? "destructive"
                      : "warning"
                }
              >
                {paymentLabel(order.paymentStatus)}
              </Badge>
            </div>

            {order.paymentMethod === "cod" && (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">دریافت وجه:</span>
                <Badge
                  variant={order.paymentCollectedAt ? "success" : "warning"}
                >
                  {order.paymentCollectedAt
                    ? `دریافت شده در ${formatOrderDate(order.paymentCollectedAt)}`
                    : "پس از تحویل، در محل"}
                </Badge>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">تأیید دریافت:</span>
              <span className="font-medium">
                {order.customerConfirmedAt
                  ? formatOrderDate(order.customerConfirmedAt)
                  : "ثبت نشده"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">تاریخچه وضعیت سفارش</h2>
          </div>

          {order.history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              تاریخچه‌ای برای این سفارش ثبت نشده است.
            </p>
          ) : (
            <ol className="space-y-3">
              {order.history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex gap-3 border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {entry.eventType === "customer_confirmation"
                        ? "تأیید دریافت توسط مشتری"
                        : ORDER_STATUS_META[entry.toStatus].label}
                    </p>
                    {entry.note && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {entry.note}
                      </p>
                    )}
                  </div>

                  <time className="shrink-0 text-[11px] text-muted-foreground">
                    {formatOrderDate(entry.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
