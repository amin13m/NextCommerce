import {
  ShoppingCart,
  Wallet,
  Users,
  Package,
  ArrowUpLeft,
  ArrowDownLeft,
} from "lucide-react"

import type {
  DashboardStat,
  DashboardStatKey,
} from "@/app/feature/dashboard/types"

const statVisuals: Record<
  DashboardStatKey,
  { icon: typeof Wallet; color: string }
> = {
  revenue: {
    icon: Wallet,
    color: "bg-primary-soft text-primary-strong",
  },
  orders: {
    icon: ShoppingCart,
    color: "bg-success-soft text-success-strong",
  },
  customers: {
    icon: Users,
    color: "bg-info-soft text-info-strong",
  },
  products: {
    icon: Package,
    color: "bg-warning-soft text-warning-strong",
  },
}

export default function DashboardStats({
  stats,
}: {
  stats: DashboardStat[]
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const visual = statVisuals[stat.key]
        const Icon = visual.icon

        return (
          <div
            key={stat.key}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${visual.color}`}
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
