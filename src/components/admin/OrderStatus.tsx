import type { DashboardStatus } from "@/app/feature/dashboard/types"
import { formatNumber } from "@/lib/format"

const statusColors: Record<
  DashboardStatus["key"],
  { bar: string; variable: string }
> = {
  delivered: { bar: "bg-success", variable: "var(--success)" },
  paid: { bar: "bg-success", variable: "var(--success)" },
  processing: { bar: "bg-primary", variable: "var(--primary)" },
  shipped: { bar: "bg-info", variable: "var(--info)" },
  pending: { bar: "bg-warning", variable: "var(--warning)" },
  canceled: { bar: "bg-danger", variable: "var(--danger)" },
}

function buildGradient(statuses: DashboardStatus[]): string {
  let cursor = 0

  const segments = statuses
    .filter((status) => status.count > 0)
    .map((status) => {
      const start = cursor
      cursor += status.percent

      return `${statusColors[status.key].variable} ${start}% ${cursor}%`
    })

  if (cursor < 100) {
    segments.push(`var(--muted) ${cursor}% 100%`)
  }

  return `conic-gradient(${segments.join(", ")})`
}

export default function OrderStatus({
  statuses,
  total,
}: {
  statuses: DashboardStatus[]
  total: number
}) {
  const gradient = buildGradient(statuses)

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <h2 className="font-bold text-foreground">
        وضعیت سفارش‌ها
      </h2>

      <p className="mt-1 text-xs text-muted-foreground">
        توزیع سفارش‌های ثبت شده
      </p>

      <div className="relative mx-auto mt-8 flex h-48 w-48 items-center justify-center rounded-full">
        <div
          className="absolute inset-0 rounded-full"
          style={{ background: gradient }}
        />

        <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card">
          <span className="text-3xl font-bold tracking-tight text-foreground">
            {formatNumber(total)}
          </span>

          <span className="mt-1 text-xs text-muted-foreground">
            کل سفارش‌ها
          </span>
        </div>
      </div>

      <div className="mt-8 space-y-5">
        {statuses.map((status) => (
          <div key={status.key}>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {status.label}
              </span>

              <span className="font-semibold text-foreground">
                {formatNumber(status.count)}
                <span className="mr-2 text-muted-foreground">
                  {formatNumber(status.percent)}٪
                </span>
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${statusColors[status.key].bar}`}
                style={{ width: `${status.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
