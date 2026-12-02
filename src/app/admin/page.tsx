import DashboardStats from "@/components/admin/DashboardStats"
import SalesChart from "@/components/admin/SalesChart"
import OrderStatus from "@/components/admin/OrderStatus"
import RecentOrders from "@/components/admin/RecentOrders"
import TopProducts from "@/components/admin/TopProducts"
import LowStockPanel from "@/components/admin/LowStockPanel"
import RecentCustomersPanel from "@/components/admin/RecentCustomersPanel"

import { getDashboardData } from "@/app/feature/dashboard/service"

export const dynamic = "force-dynamic"

export default async function AdminDashboardPage() {
  const data = await getDashboardData()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          داشبورد
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          نمای کلی عملکرد فروشگاه شما
        </p>
      </div>

      <DashboardStats stats={data.stats} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SalesChart
            total={data.revenue.total}
            change={data.revenue.change}
            positive={data.revenue.positive}
            weekly={data.revenue.weekly}
            monthly={data.revenue.monthly}
          />
        </div>

        <OrderStatus
          statuses={data.statuses}
          total={data.totalOrders}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RecentOrders orders={data.recentOrders} />
        </div>

        <TopProducts products={data.topProducts} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <LowStockPanel products={data.lowStock} />
        </div>

        <RecentCustomersPanel customers={data.recentCustomers} />
      </div>
    </div>
  )
}
