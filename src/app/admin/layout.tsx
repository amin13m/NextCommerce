import type { ReactNode } from "react"
import AdminShell from "@/components/admin/AdminShell"

export default function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <div dir="rtl" lang="fa">
      <AdminShell>{children}</AdminShell>
    </div>
  )
}