import Link from "next/link"
import { CheckCircle2, Clock, XCircle } from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"

import { PAYMENT_STATUS_META, type PaymentResultView } from "../types"

export default function PaymentResultCard({
  payment,
}: {
  payment: PaymentResultView
}) {
  const success = payment.status === "success"

  return (
    <Card>
      <CardContent className="space-y-6 py-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          {success ? (
            <CheckCircle2 className="h-8 w-8 text-success" />
          ) : payment.status === "pending" ? (
            <Clock className="h-8 w-8 text-warning" />
          ) : (
            <XCircle className="h-8 w-8 text-danger" />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold">
            {success ? "پرداخت موفق" : "پرداخت انجام نشد"}
          </h1>
          <p className="text-sm text-muted-foreground">{payment.message}</p>
        </div>

        <div className="mx-auto grid max-w-md gap-2 text-right text-sm">
          <div className="flex items-center justify-between gap-4 border-b border-border py-2">
            <span className="text-muted-foreground">شماره سفارش</span>
            <span className="font-semibold">{payment.orderNumber}</span>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-border py-2">
            <span className="text-muted-foreground">مبلغ</span>
            <span className="font-semibold">
              {formatPrice(payment.amount)} تومان
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-border py-2">
            <span className="text-muted-foreground">وضعیت پرداخت</span>
            <Badge
              variant={
                success
                  ? "success"
                  : payment.status === "pending"
                    ? "warning"
                    : "destructive"
              }
            >
              {PAYMENT_STATUS_META[payment.status].label}
            </Badge>
          </div>

          {payment.transactionId && (
            <div className="flex items-center justify-between gap-4 border-b border-border py-2">
              <span className="text-muted-foreground">شناسه تراکنش</span>
              <span className="font-mono text-xs" dir="ltr">
                {payment.transactionId}
              </span>
            </div>
          )}

          {payment.responseCode && (
            <div className="flex items-center justify-between gap-4 py-2">
              <span className="text-muted-foreground">کد پاسخ درگاه</span>
              <span className="font-mono text-xs" dir="ltr">
                {payment.responseCode}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild>
            <Link href={`/orders/${payment.orderId}`}>
              مشاهده سفارش
            </Link>
          </Button>

          <Button asChild variant="outline">
            <Link href="/orders">سفارش‌های من</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
