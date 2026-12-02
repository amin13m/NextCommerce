"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

export default function ConditionalNavbar({
  children,
}: {
  children: ReactNode
}) {
  const pathname = usePathname()

  if (/*pathname === "/admin" || pathname.startsWith("/admin/")*/false) {
    return null
  }

  return <>{children}</>
}