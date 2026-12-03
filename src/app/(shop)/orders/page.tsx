import { requireUser } from "@/app/feature/auth/auth"
import CustomerOrderList from "@/app/feature/order/components/CustomerOrderList"
import { getCustomerOrders } from "@/app/feature/order/customer-service"
import {
  ORDER_STATUSES,
  type CustomerOrderQuery,
  type OrderStatus,
} from "@/app/feature/order/types"
import Container from "@/components/layouts/Container"

export const dynamic = "force-dynamic"

interface OrdersPageProps {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined
  }>
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function OrdersPage({
  searchParams,
}: OrdersPageProps) {
  const user = await requireUser("/orders")
  const params = await searchParams

  const rawStatus = first(params.status)
  const status: OrderStatus | "all" =
    rawStatus && ORDER_STATUSES.includes(rawStatus as OrderStatus)
      ? (rawStatus as OrderStatus)
      : "all"

  const rawSearch = first(params.search)?.trim()
  const rawPage = Number(first(params.page))
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1

  const query: CustomerOrderQuery = {
    status,
    search: rawSearch || undefined,
    page,
    pageSize: 10,
  }

  const result = await getCustomerOrders(user.id, query)

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">سفارش‌های من</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            تاریخچه و وضعیت سفارش‌های ثبت‌شده شما.
          </p>
        </div>

        <CustomerOrderList result={result} query={query} />
      </Container>
    </main>
  )
}
