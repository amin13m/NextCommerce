import Link from "next/link"
import { AlertTriangle } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import PaymentResultCard from "@/app/feature/payment/components/PaymentResultCard"
import { getPaymentResultView } from "@/app/feature/payment/service"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent } from "@/components/ui"

export const dynamic = "force-dynamic"

interface PaymentResultPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function PaymentResultPage({
  searchParams,
}: PaymentResultPageProps) {
  const params = await searchParams
  const reference = first(params.ref)
  const user = await requireUser(
    reference ? `/payment/result?ref=${encodeURIComponent(reference)}` : "/orders"
  )

  if (!reference) {
    return (
      <main className="py-8">
        <Container className="max-w-xl">
          <Card>
            <CardContent className="space-y-4 py-10 text-center">
              <AlertTriangle className="mx-auto h-10 w-10 text-warning" />

              <div>
                <h1 className="text-xl font-bold">نتیجه پرداخت پیدا نشد</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  شناسه پرداخت در آدرس وجود ندارد یا معتبر نیست.
                </p>
              </div>

              <Button asChild>
                <Link href="/orders">بازگشت به سفارش‌ها</Link>
              </Button>
            </CardContent>
          </Card>
        </Container>
      </main>
    )
  }

  const payment = await getPaymentResultView(user.id, reference)

  if (!payment) {
    return (
      <main className="py-8">
        <Container className="max-w-xl">
          <Card>
            <CardContent className="space-y-4 py-10 text-center">
              <AlertTriangle className="mx-auto h-10 w-10 text-warning" />

              <div>
                <h1 className="text-xl font-bold">پرداخت پیدا نشد</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  این تراکنش وجود ندارد یا به حساب شما تعلق ندارد.
                </p>
              </div>

              <Button asChild>
                <Link href="/orders">بازگشت به سفارش‌ها</Link>
              </Button>
            </CardContent>
          </Card>
        </Container>
      </main>
    )
  }

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="max-w-2xl">
        <PaymentResultCard payment={payment} />
      </Container>
    </main>
  )
}
