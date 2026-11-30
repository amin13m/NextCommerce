"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  Tags,
  TicketPercent,
  BarChart3,
  Settings,
  MessageSquare,
  ChevronLeft,
  X,
  Store,
  LogOut,
} from "lucide-react"

const navigation = [
  {
    title: "مدیریت",
    items: [
      {
        label: "داشبورد",
        href: "/admin",
        icon: LayoutDashboard,
      },
      {
        label: "سفارش‌ها",
        href: "/admin/orders",
        icon: ShoppingBag,
        badge: "12",
      },
      {
        label: "محصولات",
        href: "/admin/products",
        icon: Package,
      },
      {
        label: "دسته‌بندی‌ها",
        href: "/admin/categories",
        icon: Tags,
      },
      {
        label: "مشتریان",
        href: "/admin/customers",
        icon: Users,
      },
    ],
  },
  {
    title: "فروش و بازاریابی",
    items: [
      {
        label: "تخفیف‌ها",
        href: "/admin/discounts",
        icon: TicketPercent,
      },
      {
        label: "گزارش‌ها",
        href: "/admin/reports",
        icon: BarChart3,
      },
      {
        label: "پیام‌ها",
        href: "/admin/messages",
        icon: MessageSquare,
        badge: "3",
      },
    ],
  },
  {
    title: "تنظیمات",
    items: [
      {
        label: "تنظیمات فروشگاه",
        href: "/admin/settings",
        icon: Settings,
      },
    ],
  },
]

interface Props {
  open: boolean
  onClose: () => void
}

export default function AdminSidebar({
  open,
  onClose,
}: Props) {
  const pathname = usePathname()

  return (
    <aside
      className={`fixed right-0 top-0 z-[60] flex h-screen w-[270px] flex-col border-l border-border bg-sidebar transition-transform duration-300 lg:top-[72px] lg:h-[calc(100vh-72px)] ${
        open ? "translate-x-0" : "translate-x-full lg:translate-x-0"
      }`}
    >
      <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-border px-6">
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-4 focus-visible:ring-offset-sidebar"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Store size={22} />
          </div>

          <div>
            <p className="text-base font-bold tracking-tight text-foreground">
              پنل مدیریت
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              فروشگاه آنلاین
            </p>
          </div>
        </Link>

        <button
          onClick={onClose}
          aria-label="بستن منو"
          className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 lg:hidden"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto p-4">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[11px] font-bold text-muted-foreground">
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`)

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center justify-between rounded-xl px-3 py-3 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${
                      active
                        ? "bg-primary-soft font-semibold text-primary-strong ring-1 ring-inset ring-primary/10"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        size={19}
                        className={
                          active
                            ? "text-primary-strong"
                            : "text-muted-foreground transition-colors duration-150 group-hover:text-foreground"
                        }
                      />

                      {item.label}
                    </span>

                    {item.badge ? (
                      <span className="rounded-lg bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger-strong">
                        {item.badge}
                      </span>
                    ) : (
                      active && (
                        <ChevronLeft
                          size={16}
                          className="text-primary-strong/70"
                        />
                      )
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-border p-4">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/60 p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft font-bold text-primary-strong ring-1 ring-inset ring-primary/10">
            م
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">
              مدیر فروشگاه
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              مدیر کل
            </p>
          </div>

          <button
            aria-label="خروج"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-danger-soft hover:text-danger-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  )
}
