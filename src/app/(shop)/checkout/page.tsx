import Link from "next/link"
import { redirect } from "next/navigation"
import { MapPin } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import { getCart } from "@/app/feature/cart/service"
import CheckoutForm from "@/app/feature/order/components/CheckoutForm"
import { getAddresses } from "@/app/feature/profile/service"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent } from "@/components/ui"

export const dynamic = "force-dynamic"

export default async function CheckoutPage() {
  const user = await requireUser("/checkout")

  const [cart, addresses] = await Promise.all([
    getCart(user.id),
    getAddresses(user.id),
  ])

  if (!cart || cart.items.length === 0 || cart.unavailableCount > 0) {
    redirect("/cart")
  }

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">ثبت سفارش</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            آدرس تحویل را انتخاب و سفارش خود را نهایی کنید.
          </p>
        </div>

        {addresses.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <MapPin className="h-7 w-7" />
              </span>

              <div>
                <h2 className="text-lg font-bold">آدرسی ثبت نکرده‌اید</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  برای ثبت سفارش، ابتدا یک آدرس تحویل در پروفایل خود اضافه کنید.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button asChild>
                  <Link href="/profile">افزودن آدرس</Link>
                </Button>

                <Button asChild variant="outline">
                  <Link href="/cart">بازگشت به سبد خرید</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <CheckoutForm cart={cart} addresses={addresses} />
        )}
      </Container>
    </main>
  )
}
