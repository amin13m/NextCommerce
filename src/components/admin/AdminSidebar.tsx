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
  Boxes,
  Award,
  CreditCard,
  ScrollText,
} from "lucide-react"

import { UserLogout } from "@/app/feature/auth/actions/logout"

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
        badgeKey: "orders" as const,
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
        label: "برندها",
        href: "/admin/brands",
        icon: Award,
      },
      {
        label: "مشتریان",
        href: "/admin/customers",
        icon: Users,
      },
      {
        label: "موجودی",
        href: "/admin/inventory",
        icon: Boxes,
        badgeKey: "inventory" as const,
      },
      {
        label: "پرداخت‌ها",
        href: "/admin/payments",
        icon: CreditCard,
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
      {
        label: "سوابق حسابرسی",
        href: "/admin/audit-logs",
        icon: ScrollText,
        superAdminOnly: true,
      },
    ],
  },
]

interface Props {
  open: boolean
  onClose: () => void
  pendingOrders: number
  lowStockCount: number
  user: {
    name: string
    role: string
  }
}

const roleLabels: Record<string, string> = {
  super_admin: "مدیر کل",
  admin: "مدیر",
  user: "کاربر",
}

export  function AdminSidebar({
  open,
  onClose,
  pendingOrders,
  lowStockCount,
  user,
}: Props) {
  const pathname = usePathname()

  const badges: Record<"orders" | "inventory", number> = {
    orders: pendingOrders,
    inventory: lowStockCount,
  }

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
              {group.items
                .filter(
                  (item) =>
                    !("superAdminOnly" in item) ||
                    user.role === "super_admin"
                )
                .map((item) => {
                const Icon = item.icon
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`)

                const badgeKey = "badgeKey" in item ? item.badgeKey : undefined
                const badgeValue =
                  badgeKey ? badges[badgeKey] : 0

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

                    {badgeValue > 0 ? (
                      <span className="rounded-lg bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger-strong">
                        {badgeValue.toLocaleString("fa-IR")}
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
            {user.name.charAt(0)}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">
              {user.name}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {roleLabels[user.role] ?? user.role}
            </p>
          </div>

          <form action={UserLogout}>
            <button
              type="submit"
              aria-label="خروج"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors duration-150 hover:bg-danger-soft hover:text-danger-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              <LogOut size={18} />
            </button>
          </form>
        </div>
      </div>
    </aside>
  )
}
