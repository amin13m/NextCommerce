import DashboardStats from "@/components/admin/DashboardStats"
import SalesChart from "@/components/admin/SalesChart"
import OrderStatus from "@/components/admin/OrderStatus"
import RecentOrders from "@/components/admin/RecentOrders"
import TopProducts from "@/components/admin/TopProducts"

export default function AdminDashboardPage() {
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

      <DashboardStats />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SalesChart />
        </div>

        <OrderStatus />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RecentOrders />
        </div>

        <TopProducts />
      </div>
    </div>
  )
}
