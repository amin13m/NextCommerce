import { getCurrentUser } from "@/app/feature/auth/auth"
import { getGuestCart, getCart } from "@/app/feature/cart/service"
import { readGuestCartToken } from "@/app/feature/cart/guest"
import CartView from "@/app/feature/cart/components/CartView"
import Container from "@/components/layouts/Container"

export const dynamic = "force-dynamic"

export default async function CartPage() {
  const user = await getCurrentUser()
  const cart = user
    ? await getCart(user.id)
    : await getGuestCart(await readGuestCartToken())

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">سبد خرید</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            تعداد و ترکیب محصولات سبد خود را بررسی کنید.
          </p>
        </div>

        <CartView cart={cart} isGuest={!user} />
      </Container>
    </main>
  )
}
