import { getCustomerOrders, getCustomerOrderStats } from "@/app/feature/order/customer-service"
import {
  getAddresses,
  getProfileCompletion,
} from "@/app/feature/profile/service"
import { getWishlistCount } from "@/app/feature/wishlist/service"

import type { CustomerDashboardData } from "./types"

export async function getCustomerDashboard(
  userId: number
): Promise<CustomerDashboardData> {
  const [
    orders,
    recent,
    wishlistCount,
    addresses,
    completion,
  ] = await Promise.all([
    getCustomerOrderStats(userId),
    getCustomerOrders(userId, { page: 1, pageSize: 4 }),
    getWishlistCount(userId),
    getAddresses(userId),
    getProfileCompletion(userId),
  ])

  return {
    orders,
    recentOrders: recent.items,
    wishlistCount,
    addressCount: addresses.length,
    completion,
  }
}
