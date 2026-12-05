import DashboardStats from "@/components/admin/DashboardStats"
import SalesChart from "@/components/admin/SalesChart"
import OrderStatus from "@/components/admin/OrderStatus"
import TopProducts from "@/components/admin/TopProducts"
import OperationsDashboard from "@/components/admin/OperationsDashboard"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  getDashboardData,
  getOperationsDashboard,
} from "@/app/feature/dashboard/service"

export const dynamic = "force-dynamic"

export default async function AdminDashboardPage() {
  const user = await requirePermission("dashboard.view")

  const showSales =
    user.isSuperAdmin || user.permissions.includes("reports.view")

  const [operations, sales] = await Promise.all([
    getOperationsDashboard(user),
    showSales ? getDashboardData() : Promise.resolve(null),
  ])

  const roleLabel =
    user.roles.find((role) => role.isSuperAdmin)?.name ??
    user.roles[0]?.name ??
    (user.role === "super_admin"
      ? "مدیر کل"
      : user.role === "admin"
        ? "مدیر"
        : "کاربر")

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          داشبورد
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          {showSales
            ? "نمای کلی عملکرد فروشگاه و وضعیت عملیاتی"
            : "وظایف، هشدارها و صف‌های کاری مرتبط با دسترسی شما"}
        </p>
      </div>

      <OperationsDashboard data={operations} roleLabel={roleLabel} />

      {sales && (
        <div className="space-y-6 border-t border-border pt-6">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              تحلیل فروش و فروشگاه
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              این بخش تنها برای نقش‌هایی نمایش داده می‌شود که دسترسی گزارش‌ها
              دارند.
            </p>
          </div>

          <DashboardStats stats={sales.stats} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SalesChart
                total={sales.revenue.total}
                change={sales.revenue.change}
                positive={sales.revenue.positive}
                weekly={sales.revenue.weekly}
                monthly={sales.revenue.monthly}
              />
            </div>

            <OrderStatus
              statuses={sales.statuses}
              total={sales.totalOrders}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <TopProducts products={sales.topProducts} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
