import { notFound, redirect } from "next/navigation"
import { CreditCard, ShieldAlert, Store } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import { formatPrice } from "@/app/feature/product/utils"
import MockPaymentPanel from "@/app/feature/payment/components/MockPaymentPanel"
import { getMockPaymentView } from "@/app/feature/payment/service"
import { formatJalaliDateTime } from "@/lib/format"
import Container from "@/components/layouts/Container"
import { Badge, Card, CardContent } from "@/components/ui"

export const dynamic = "force-dynamic"

interface MockPaymentPageProps {
  params: Promise<{ reference: string }>
}

export default async function MockPaymentPage({
  params,
}: MockPaymentPageProps) {
  const { reference } = await params
  const user = await requireUser(`/payment/mock/${reference}`)

  const payment = await getMockPaymentView(user.id, reference)

  if (!payment) {
    notFound()
  }

  if (payment.status !== "pending" || payment.isExpired) {
    redirect(`/payment/result?ref=${encodeURIComponent(reference)}`)
  }

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="max-w-3xl space-y-5">
        <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-strong">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">درگاه پرداخت آزمایشی — محیط تست</p>
            <p className="mt-1 text-xs">
              این صفحه شبیه‌ساز درگاه بانکی است و هیچ تراکنش واقعی انجام
              نمی‌شود.
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-strong">
                  <Store className="h-6 w-6" />
                </span>

                <div>
                  <h1 className="text-lg font-bold">{payment.merchantName}</h1>
                  <p className="text-xs text-muted-foreground">
                    شناسه پذیرنده: MOCK-STORE
                  </p>
                </div>
              </div>

              <Badge variant="warning">محیط آزمایشی</Badge>
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">شماره سفارش</p>
                <p className="mt-1 font-bold">{payment.orderNumber}</p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">مبلغ قابل پرداخت</p>
                <p className="mt-1 font-bold text-primary">
                  {formatPrice(payment.amount)} تومان
                </p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">شرح پرداخت</p>
                <p className="mt-1 font-semibold">{payment.description}</p>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">شناسه پرداخت</p>
                <p className="mt-1 break-all font-mono text-[11px]" dir="ltr">
                  {payment.reference}
                </p>
              </div>

              {payment.expiresAt && (
                <div className="rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">
                    اعتبار نشست پرداخت
                  </p>
                  <p className="mt-1 font-semibold">
                    تا {formatJalaliDateTime(payment.expiresAt)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
              <CreditCard className="h-4 w-4" />
              نتیجه پرداخت فقط پس از تأیید سرور اعمال می‌شود؛ مبلغ از سمت
              سفارش خوانده می‌شود.
            </div>

            <MockPaymentPanel
              reference={payment.reference}
              amount={payment.amount}
            />
          </CardContent>
        </Card>
      </Container>
    </main>
  )
}
