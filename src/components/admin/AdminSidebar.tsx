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
  ShieldCheck,
  UserCog,
  Bell,
  ClipboardList,
  ClipboardCheck,
  Truck,
  Warehouse,
  PackagePlus,
  ImageIcon,
  Star,
  LayoutTemplate,
  Blocks,
} from "lucide-react"

import { UserLogout } from "@/app/feature/auth/actions/logout"
import { useAccess } from "@/app/feature/auth/components/PermissionProvider"

const navigation = [
  {
    title: "مدیریت",
    items: [
      {
        label: "داشبورد",
        href: "/admin",
        icon: LayoutDashboard,
        permission: "dashboard.view",
      },
      {
        label: "اعلان‌ها",
        href: "/admin/notifications",
        icon: Bell,
        badgeKey: "notifications" as const,
        permission: "notifications.view",
        module: "notifications",
      },
      {
        label: "وظایف",
        href: "/admin/tasks?status=open",
        icon: ClipboardList,
        badgeKey: "tasks" as const,
        permission: "tasks.view",
        module: "tasks",
      },
      {
        label: "سفارش‌ها",
        href: "/admin/orders",
        icon: ShoppingBag,
        badgeKey: "orders" as const,
        permission: "orders.view",
        module: "orders",
      },
      {
        label: "محصولات",
        href: "/admin/products",
        icon: Package,
        permission: "products.view",
        module: "products",
      },
      {
        label: "دسته‌بندی‌ها",
        href: "/admin/categories",
        icon: Tags,
        permission: "categories.view",
        module: "categories",
      },
      {
        label: "برندها",
        href: "/admin/brands",
        icon: Award,
        permission: "brands.view",
        module: "brands",
      },
      {
        label: "برچسب‌ها",
        href: "/admin/tags",
        icon: Tags,
        permission: "tags.view",
        module: "tags",
      },
      {
        label: "کتابخانه رسانه",
        href: "/admin/media",
        icon: ImageIcon,
        permission: "media.view",
        module: "media",
      },
      {
        label: "مشتریان",
        href: "/admin/customers",
        icon: Users,
        permission: "customers.view",
        module: "customers",
      },
      {
        label: "موجودی",
        href: "/admin/inventory",
        icon: Boxes,
        badgeKey: "inventory" as const,
        permission: "inventory.view",
        module: "inventory",
      },
      {
        label: "آماده‌سازی سفارش",
        href: "/admin/fulfillment",
        icon: ClipboardCheck,
        permission: "fulfillment.view",
        module: "fulfillment",
      },
      {
        label: "پیک من",
        href: "/admin/courier",
        icon: Truck,
        permission: "courier.view",
        module: "courier",
      },
      {
        label: "انبارها",
        href: "/admin/inventory/warehouses",
        icon: Warehouse,
        permission: "warehouses.view",
        module: "warehouses",
      },
      {
        label: "رسید کالا",
        href: "/admin/inventory/receipts",
        icon: PackagePlus,
        permission: "inventory.view",
        module: "inventory",
      },
      {
        label: "شمارش موجودی",
        href: "/admin/inventory/counts",
        icon: ClipboardList,
        permission: "inventory.view",
        module: "inventory",
      },
      {
        label: "پرداخت‌ها",
        href: "/admin/payments",
        icon: CreditCard,
        permission: "payments.view",
        module: "payments",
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
        permission: "discounts.view",
        module: "discounts",
      },
      {
        label: "نظرات",
        href: "/admin/reviews",
        icon: Star,
        permission: "reviews.view",
        module: "reviews",
      },
      {
        label: "پرسش و پاسخ",
        href: "/admin/questions",
        icon: MessageSquare,
        permission: "questions.view",
        module: "questions",
      },
      {
        label: "محتوا و بنرها",
        href: "/admin/content",
        icon: LayoutTemplate,
        permission: "content.view",
        module: "content",
      },
      {
        label: "گزارش‌ها",
        href: "/admin/reports",
        icon: BarChart3,
        permission: "reports.view",
        module: "reports",
      },
      {
        label: "پیام‌ها",
        href: "/admin/messages",
        icon: MessageSquare,
        permission: "messages.view",
        module: "messages",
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
        permission: "settings.view",
        module: "settings",
      },
      {
        label: "ماژول‌ها",
        href: "/admin/modules",
        icon: Blocks,
        permission: "modules.manage",
      },
      {
        label: "کارکنان",
        href: "/admin/staff",
        icon: UserCog,
        permission: "staff.view",
        module: "staff",
      },
      {
        label: "نقش‌ها و دسترسی‌ها",
        href: "/admin/settings/roles",
        icon: ShieldCheck,
        permission: "roles.view",
        module: "roles",
      },
      {
        label: "سوابق حسابرسی",
        href: "/admin/audit-logs",
        icon: ScrollText,
        permission: "audit.view",
        module: "audit",
      },
    ],
  },
]

interface Props {
  open: boolean
  onClose: () => void
  pendingOrders: number
  lowStockCount: number
  outOfStockCount: number
  unreadNotifications: number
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

export  function AdminSidebar({
  open,
  onClose,
  pendingOrders,
  lowStockCount,
  outOfStockCount,
  unreadNotifications,
  openTasks,
  enabledModules,
  user,
}: Props) {
  const pathname = usePathname()

  const badges: Record<
    "orders" | "inventory" | "notifications" | "tasks",
    number
  > = {
    orders: pendingOrders,
    inventory: lowStockCount + outOfStockCount,
    notifications: unreadNotifications,
    tasks: openTasks,
  }

  /* One permission implementation for every client control (see useAccess). */
  const access = useAccess()

  function isModuleAvailable(moduleId: string | undefined) {
    if (!moduleId) return true
    return enabledModules.includes(moduleId)
  }

  const visibleNavigation = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          access.hasPermission(item.permission) &&
          isModuleAvailable("module" in item ? item.module : undefined)
      ),
    }))
    .filter((group) => group.items.length > 0)

  return (
    <aside
      className={`fixed right-0 top-0 z-[70] flex h-screen w-[270px] flex-col border-l border-border bg-sidebar transition-transform duration-300 lg:top-[72px] lg:h-[calc(100vh-72px)] ${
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
        {visibleNavigation.map((group) => (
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
              {user.roleLabel}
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
