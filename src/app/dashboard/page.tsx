import Link from "next/link"
import {
  ArrowLeft,
  Heart,
  MapPin,
  Package,
  ShoppingBag,
  UserRound,
  Wallet,
} from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import UserAvatar from "@/app/feature/auth/components/UserAvatar"
import OrderStatusBadge from "@/app/feature/order/components/OrderStatusBadge"
import { formatPrice } from "@/app/feature/product/utils"
import { formatOrderDate, formatOrderNumber } from "@/app/feature/order/utils"
import { getCustomerDashboard } from "@/app/feature/customer-dashboard/service"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent, CardHeader } from "@/components/ui"

export const dynamic = "force-dynamic"

const quickLinks = [
  {
    href: "/orders",
    title: "سفارش‌های من",
    description: "پیگیری و مشاهده تاریخچه سفارش‌ها",
    icon: Package,
  },
  {
    href: "/wishlist",
    title: "علاقه‌مندی‌ها",
    description: "محصولاتی که نشان کرده‌اید",
    icon: Heart,
  },
  {
    href: "/profile",
    title: "پروفایل و آدرس‌ها",
    description: "ویرایش اطلاعات و مدیریت آدرس",
    icon: UserRound,
  },
  {
    href: "/cart",
    title: "سبد خرید",
    description: "ادامه فرآیند خرید",
    icon: ShoppingBag,
  },
]

export default async function DashboardPage() {
  const user = await requireUser("/dashboard")
  const data = await getCustomerDashboard(user.id)

  const stats = [
    {
      label: "تعداد سفارش‌ها",
      value: data.orders.orderCount.toLocaleString("fa-IR"),
      icon: Package,
    },
    {
      label: "مجموع خریدها",
      value: `${formatPrice(data.orders.totalSpent)} تومان`,
      icon: Wallet,
    },
    {
      label: "علاقه‌مندی‌ها",
      value: data.wishlistCount.toLocaleString("fa-IR"),
      icon: Heart,
    },
    {
      label: "آدرس‌ها",
      value: data.addressCount.toLocaleString("fa-IR"),
      icon: MapPin,
    },
  ]

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />

                <div>
                  <h1 className="text-xl font-bold sm:text-2xl">
                    خوش آمدید، {user.name}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </div>

              <Button asChild variant="outline" size="sm">
                <Link href="/profile">
                  ویرایش پروفایل
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">تکمیل حساب کاربری</span>
              <span className="text-muted-foreground">
                {data.completion.percentage.toLocaleString("fa-IR")}٪
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${data.completion.percentage}%` }}
              />
            </div>

            {data.completion.missing.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                موارد تکمیل‌نشده: {data.completion.missing.join("، ")}
              </p>
            ) : (
              <p className="text-xs text-success-strong">
                همه اطلاعات حساب شما کامل است.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <Card key={item.label}>
              <CardContent className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <item.icon className="h-5 w-5" />
                </span>

                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="mt-1 truncate text-lg font-bold">
                    {item.value}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">آخرین سفارش‌ها</h2>

                <Button asChild variant="ghost" size="sm">
                  <Link href="/orders">همه سفارش‌ها</Link>
                </Button>
              </div>

              {data.recentOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  هنوز سفارشی ثبت نکرده‌اید.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {data.recentOrders.map((order) => (
                    <Link
                      key={order.id}
                      href={`/orders/${order.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 transition hover:text-primary"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          سفارش {formatOrderNumber(order.id)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatOrderDate(order.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <OrderStatusBadge status={order.status} />
                        <span className="text-sm font-bold">
                          {formatPrice(order.total)} تومان
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <h2 className="text-lg font-bold">دسترسی سریع</h2>

              <div className="grid gap-2">
                {quickLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 rounded-xl border border-border p-3 transition hover:border-primary/40 hover:bg-muted"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                      <item.icon className="h-5 w-5" />
                    </span>

                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">
                        {item.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </Container>
    </main>
  )
}
