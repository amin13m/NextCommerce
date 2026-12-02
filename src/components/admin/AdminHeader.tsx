"use client"

import { useState, useSyncExternalStore } from "react"

import Link from "next/link"

import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
} from "lucide-react"

interface Props {
  onMenuClick: () => void
  pendingOrders: number
  lowStockCount: number
  outOfStockCount: number
  user: {
    name: string
    role: string
  }
}

function subscribeToTheme(callback: () => void) {
  const observer = new MutationObserver(callback)

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  })

  return () => observer.disconnect()
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark")
}

function getServerThemeSnapshot() {
  return false
}

const iconButton =
  "rounded-xl p-2.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card"

export function AdminHeader({
  onMenuClick,
  pendingOrders,
  lowStockCount,
  outOfStockCount,
  user,
}: Props) {
  const dark = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  )
  const [showNotifications, setShowNotifications] = useState(false)

  const notifications = [
    pendingOrders > 0
      ? {
          id: "orders",
          text: `${pendingOrders.toLocaleString("fa-IR")} سفارش در انتظار پردازش است.`,
          href: "/admin/orders?status=pending",
        }
      : null,
    lowStockCount + outOfStockCount > 0
      ? {
          id: "stock",
          text: `${lowStockCount.toLocaleString("fa-IR")} محصول کم‌موجود و ${outOfStockCount.toLocaleString("fa-IR")} محصول ناموجود است.`,
          href: "/admin/inventory",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)

  function toggleTheme() {
    document.documentElement.classList.toggle("dark")
  }

  return (
    <header className="sticky top-16 z-30 flex h-[76px] items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-md sm:px-6 lg:top-[72px] lg:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          aria-label="باز کردن منو"
          className="rounded-xl border border-border bg-card p-2.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card lg:hidden"
        >
          <Menu size={20} />
        </button>

        <div className="hidden h-10 w-[300px] items-center gap-3 rounded-xl border border-border bg-muted/60 px-3 transition focus-within:border-primary/40 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15 sm:flex">
          <Search size={18} className="shrink-0 text-muted-foreground" />

          <input
            placeholder="جستجو در پنل مدیریت..."
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />

          <kbd className="shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ⌘ K
          </kbd>
        </div>

        <span className="text-sm font-bold text-foreground sm:hidden">
          داشبورد مدیریت
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
{/*        <button
          onClick={toggleTheme}
          aria-label="تغییر تم"
          aria-pressed={dark}
          className={iconButton}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>*/}

        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="اعلان‌ها"
            aria-expanded={showNotifications}
            className={`relative ${iconButton}`}
          >
            <Bell size={20} />

            {notifications.length > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger ring-2 ring-card" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute left-0 top-12 w-72 rounded-2xl border border-border bg-surface-elevated p-4 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.28)]">
              <p className="font-bold text-foreground">
                اعلان‌ها
              </p>

              <div className="mt-3 space-y-2 text-sm">
                {notifications.length === 0 && (
                  <p className="rounded-xl border border-border bg-muted/60 p-3 text-muted-foreground">
                    اعلان جدیدی وجود ندارد.
                  </p>
                )}

                {notifications.map((notification) => (
                  <Link
                    key={notification.id}
                    href={notification.href}
                    onClick={() => setShowNotifications(false)}
                    className="block rounded-xl border border-border bg-muted/60 p-3 text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    {notification.text}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mx-1 hidden h-8 w-px bg-border sm:block" />

        <Link
          href="/admin/customers"
          className="flex items-center gap-2 rounded-xl p-1 transition-colors duration-150 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft font-bold text-primary-strong ring-1 ring-inset ring-primary/10">
            {user.name.charAt(0)}
          </div>

          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-foreground">
              {user.name}
            </p>

            <p className="mt-1 text-[11px] text-muted-foreground">
              خوش آمدید
            </p>
          </div>

          <ChevronDown
            size={16}
            className="hidden text-muted-foreground sm:block"
          />
        </Link>
      </div>
    </header>
  )
}
