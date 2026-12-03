import { Badge } from "@/components/ui"

import { ORDER_STATUS_META, type OrderStatus } from "../types"

interface OrderStatusBadgeProps {
  status: OrderStatus
}

export default function OrderStatusBadge({
  status,
}: OrderStatusBadgeProps) {
  const meta = ORDER_STATUS_META[status]

  const variant =
    status === "canceled"
      ? "destructive"
      : status === "pending"
        ? "warning"
        : status === "shipped"
          ? "primary"
          : "success"

  return <Badge variant={variant}>{meta.label}</Badge>
}
