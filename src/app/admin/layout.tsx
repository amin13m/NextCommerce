import type { ReactNode } from "react"

import { requireAdmin } from "@/app/feature/auth/auth"
import { getAdminShellCounts } from "@/app/feature/dashboard/service"
import { getEnabledModuleIds } from "@/app/feature/module/service"
import {
  getRecentNotifications,
  getUnreadNotificationCount,
} from "@/app/feature/notifications/service"
import { getTaskCounts } from "@/app/feature/tasks/service"
import AdminShell from "@/components/admin/AdminShell"

export default async function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  const user = await requireAdmin()

  const [counts, unreadNotifications, recentNotifications, taskCounts, enabledModules] =
    await Promise.all([
      getAdminShellCounts(),
      getUnreadNotificationCount(user),
      getRecentNotifications(user, 5),
      getTaskCounts(user),
      getEnabledModuleIds(),
    ])

  return (
    <div dir="rtl" lang="fa">
      <AdminShell
        pendingOrders={counts.pendingOrders}
        lowStockCount={counts.lowStockCount}
        outOfStockCount={counts.outOfStockCount}
        unreadNotifications={unreadNotifications}
        recentNotifications={recentNotifications.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          href: item.href,
          priority: item.priority,
          createdAt: item.createdAt?.toISOString() ?? null,
        }))}
        openTasks={taskCounts.open}
        enabledModules={enabledModules}
        user={{
          name: user.name,
          role: user.role,
          roleLabel:
            user.roles.find((role) => role.isSuperAdmin)?.name ??
            user.roles[0]?.name ??
            (user.role === "super_admin"
              ? "مدیر کل"
              : user.role === "admin"
                ? "مدیر"
                : "کاربر"),
          permissions: user.permissions,
          isSuperAdmin: user.isSuperAdmin,
        }}
      >
        {children}
      </AdminShell>
    </div>
  )
}
