import type { ReactNode } from "react"

import { requireAdmin } from "@/app/feature/auth/auth"
import { getAdminShellCounts } from "@/app/feature/dashboard/service"
import AdminShell from "@/components/admin/AdminShell"

export default async function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  const user = await requireAdmin()
  const counts = await getAdminShellCounts()

  return (
    <div dir="rtl" lang="fa">
      <AdminShell
        pendingOrders={counts.pendingOrders}
        lowStockCount={counts.lowStockCount}
        outOfStockCount={counts.outOfStockCount}
        user={{
          name: user.name,
          role: user.role,
        }}
      >
        {children}
      </AdminShell>
    </div>
  )
}
