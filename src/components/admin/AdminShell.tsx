"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { PermissionProvider } from "@/app/feature/auth/components/PermissionProvider"

import { AdminHeader } from "./AdminHeader"
import { AdminSidebar } from "./AdminSidebar"

interface RecentNotification {
  id: number
  title: string
  body: string
  href: string | null
  priority: string
  createdAt: string | null
}

interface Props {
  children: React.ReactNode
  pendingOrders: number
  lowStockCount: number
  outOfStockCount: number
  unreadNotifications: number
  recentNotifications: RecentNotification[]
  openTasks: number
  enabledModules: string[]
  user: {
    name: string
    role: string
    roleLabel: string
    permissions: string[]
    isSuperAdmin: boolean
  }
}

export default function AdminShell(props: Props) {
  /*
   * The server-resolved permission matrix is scoped to the admin shell, so
   * every client control inside it reads the same source of truth.
   */
  return (
    <PermissionProvider
      permissions={props.user.permissions}
      isSuperAdmin={props.user.isSuperAdmin}
    >
      <AdminShellContent {...props} />
    </PermissionProvider>
  )
}

function AdminShellContent({
  children,
  pendingOrders,
  lowStockCount,
  outOfStockCount,
  unreadNotifications,
  recentNotifications,
  openTasks,
  enabledModules,
  user,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router = useRouter()

  /*
   * Lightweight real-time update: the server component re-runs so bell/task
   * badges and dashboard panels stay in sync. Polling avoids adding a socket
   * dependency while preserving the existing server-action architecture.
   */
  useEffect(() => {
    function refresh() {
      if (document.visibilityState === "visible") {
        router.refresh()
      }
    }

    const timer = window.setInterval(refresh, 30_000)

    window.addEventListener("focus", refresh)
    document.addEventListener("visibilitychange", refresh)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [router])

  return (
    <div className="admin-theme min-h-screen overflow-x-clip bg-background text-foreground antialiased">
      <AdminSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pendingOrders={pendingOrders}
        lowStockCount={lowStockCount}
        outOfStockCount={outOfStockCount}
        unreadNotifications={unreadNotifications}
        openTasks={openTasks}
        enabledModules={enabledModules}
        user={user}
      />

      {sidebarOpen && (
        <button
          aria-label="بستن منو"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-50 cursor-default bg-overlay backdrop-blur-[2px] lg:hidden"
        />
      )}

      <div className="min-h-screen lg:mr-[270px]">
        <AdminHeader
          onMenuClick={() => setSidebarOpen(true)}
          unreadNotifications={unreadNotifications}
          recentNotifications={recentNotifications}
          openTasks={openTasks}
          user={user}
        />

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1600px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
