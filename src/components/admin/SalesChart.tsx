"use client"

import { useState } from "react"
import { ChevronDown, TrendingUp } from "lucide-react"

import type { DashboardTrendPoint } from "@/app/feature/dashboard/types"
import { formatPrice } from "@/lib/format"

interface Props {
  total: number
  change: string
  positive: boolean
  weekly: DashboardTrendPoint[]
  monthly: DashboardTrendPoint[]
}

function toBars(data: DashboardTrendPoint[]) {
  const max = Math.max(...data.map((item) => item.value), 1)

  return data.map((item) => ({
    ...item,
    height: item.value > 0 ? Math.max(6, Math.round((item.value / max) * 100)) : 0,
  }))
}

export default function SalesChart({
  total,
  change,
  positive,
  weekly,
  monthly,
}: Props) {
  const [period, setPeriod] = useState("هفتگی")

  const data = toBars(period === "هفتگی" ? weekly : monthly)

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-foreground">
            آمار فروش
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            بررسی روند درآمد فروشگاه
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`flex items-center gap-1 text-xs font-bold ${
              positive ? "text-success-strong" : "text-danger-strong"
            }`}
          >
            <TrendingUp size={15} className={positive ? "" : "rotate-180"} />
            {change}
          </span>

          <div className="relative">
            <select
              aria-label="دوره گزارش فروش"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="appearance-none rounded-lg border border-border bg-card py-2 pl-8 pr-3 text-xs font-bold text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option>هفتگی</option>
              <option>ماهانه</option>
            </select>

            <ChevronDown
              size={13}
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-foreground">
            {formatPrice(total)}
          </span>

          <span className="mb-1 text-xs text-muted-foreground">
            تومان
          </span>
        </div>

        <div className="relative mt-8 h-[220px]">
          <div className="absolute inset-0 flex flex-col justify-between">
            {[100, 75, 50, 25, 0].map((value) => (
              <div
                key={value}
                className="flex items-center gap-3"
              >
                <span className="w-7 text-[10px] text-muted-foreground">
                  {value}
                </span>

                <div className="h-px flex-1 border-t border-dashed border-border" />
              </div>
            ))}
          </div>

          <div className="absolute inset-x-10 bottom-0 top-0 flex items-end justify-around">
            {data.map((item, index) => (
              <div
                key={`${item.label}-${index}`}
                className="flex h-full flex-1 flex-col items-center justify-end gap-3"
              >
                <div
                  className="w-5 max-w-[30px] rounded-t-lg bg-primary transition-all duration-500 hover:bg-primary-hover sm:w-8"
                  style={{
                    height: `${item.height}%`,
                  }}
                  title={`${formatPrice(item.value)} تومان`}
                />

                <span className="whitespace-nowrap text-[10px] text-muted-foreground">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
