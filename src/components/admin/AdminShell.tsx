"use client"

import { useState } from "react"
import {AdminSidebar} from "./AdminSidebar"
import {AdminHeader} from "./AdminHeader"

interface Props {
  children: React.ReactNode
  pendingOrders: number
  lowStockCount: number
  outOfStockCount: number
  user: {
    name: string
    role: string
  }
}

export default function AdminShell({
  children,
  pendingOrders,
  lowStockCount,
  outOfStockCount,
  user,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="admin-theme min-h-screen overflow-x-clip bg-background text-foreground antialiased">
      <AdminSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pendingOrders={pendingOrders}
        lowStockCount={lowStockCount}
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
          pendingOrders={pendingOrders}
          lowStockCount={lowStockCount}
          outOfStockCount={outOfStockCount}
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
