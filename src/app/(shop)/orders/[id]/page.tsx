import { notFound } from "next/navigation"

import { requireUser } from "@/app/feature/auth/auth"
import CustomerOrderDetailView from "@/app/feature/order/components/CustomerOrderDetailView"
import { getCustomerOrderDetail } from "@/app/feature/order/customer-service"
import Container from "@/components/layouts/Container"

export const dynamic = "force-dynamic"

interface OrderDetailPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { id } = await params
  const orderId = Number(id)

  if (!Number.isInteger(orderId) || orderId <= 0) {
    notFound()
  }

  const user = await requireUser(`/orders/${orderId}`)
  const order = await getCustomerOrderDetail(user.id, orderId)

  if (!order) {
    notFound()
  }

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <CustomerOrderDetailView order={order} />
      </Container>
    </main>
  )
}
