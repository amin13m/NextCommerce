import {
  ShoppingCart,
  Wallet,
  Users,
  Package,
  ArrowUpLeft,
  ArrowDownLeft,
} from "lucide-react"

const stats = [
  {
    title: "فروش کل",
    value: "۱۲۸,۵۰۰,۰۰۰",
    unit: "تومان",
    change: "۱۲.۸٪",
    positive: true,
    icon: Wallet,
    color: "bg-primary-soft text-primary-strong",
  },
  {
    title: "سفارش‌ها",
    value: "۱,۲۸۴",
    unit: "سفارش",
    change: "۸.۲٪",
    positive: true,
    icon: ShoppingCart,
    color: "bg-success-soft text-success-strong",
  },
  {
    title: "مشتریان",
    value: "۸,۵۴۰",
    unit: "نفر",
    change: "۴.۵٪",
    positive: true,
    icon: Users,
    color: "bg-info-soft text-info-strong",
  },
  {
    title: "محصولات",
    value: "۳۵۶",
    unit: "محصول",
    change: "۲.۱٪",
    positive: false,
    icon: Package,
    color: "bg-warning-soft text-warning-strong",
  },
]

export default function DashboardStats() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon

        return (
          <div
            key={stat.title}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.color}`}
              >
                <Icon size={23} />
              </div>

              <span
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold ${
                  stat.positive
                    ? "bg-success-soft text-success-strong"
                    : "bg-danger-soft text-danger-strong"
                }`}
              >
                {stat.positive ? (
                  <ArrowUpLeft size={14} />
                ) : (
                  <ArrowDownLeft size={14} />
                )}

                {stat.change}
              </span>
            </div>

            <p className="mt-5 text-sm text-muted-foreground">
              {stat.title}
            </p>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {stat.value}
              </span>

              <span className="text-xs text-muted-foreground">
                {stat.unit}
              </span>
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              نسبت به ماه گذشته
            </p>
          </div>
        )
      })}
    </div>
  )
}
