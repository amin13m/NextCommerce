import type {
  CustomerOrderListItem,
  CustomerOrderStats,
} from "@/app/feature/order/types"

export type CustomerDashboardData = {
  orders: CustomerOrderStats
  recentOrders: CustomerOrderListItem[]
  wishlistCount: number
  addressCount: number
  completion: {
    percentage: number
    missing: string[]
  }
}
