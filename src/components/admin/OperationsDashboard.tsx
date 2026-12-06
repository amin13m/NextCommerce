import Link from "next/link"

import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react"

import { EmptyState } from "@/components/admin/ui"
import type {
  DashboardMetricTone,
  OperationsDashboard,
} from "@/app/feature/dashboard/types"
import { TASK_PRIORITY_META, taskTypeLabel } from "@/app/feature/tasks/types"
import {
  formatJalaliDateTime,
  formatNumber,
} from "@/lib/format"

const TONE_CLASSES: Record<
  DashboardMetricTone,
  { box: string; icon: string }
> = {
  primary: {
    box: "border-primary/20 bg-primary-soft/40",
    icon: "bg-primary-soft text-primary-strong",
  },
  success: {
    box: "border-success/20 bg-success-soft/40",
    icon: "bg-success-soft text-success-strong",
  },
  warning: {
    box: "border-warning/20 bg-warning-soft/40",
    icon: "bg-warning-soft text-warning-strong",
  },
  danger: {
    box: "border-danger/20 bg-danger-soft/40",
    icon: "bg-danger-soft text-danger-strong",
  },
  info: {
    box: "border-info/20 bg-info-soft/40",
    icon: "bg-info-soft text-info-strong",
  },
  muted: {
    box: "border-border bg-muted/40",
    icon: "bg-muted text-muted-foreground",
  },
}

const METRIC_ICONS: Record<string, typeof ShoppingBag> = {
  revenue: CreditCard,
  "pending-orders": ShoppingBag,
  "paid-orders": ShoppingBag,
  "processing-orders": Package,
  "low-stock": AlertTriangle,
  "out-of-stock": AlertTriangle,
  "payment-failed": CreditCard,
  "cod-awaiting": CreditCard,
  "open-tasks": ClipboardList,
  "open-tasks-count": ClipboardList,
  customers: Users,
}

function metricIcon(key: string) {
  return METRIC_ICONS[key] ?? Activity
}

export default function OperationsDashboard({
  data,
  roleLabel,
}: {
  data: OperationsDashboard
  roleLabel: string
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-foreground">
              میز کار {roleLabel}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              این بخش بر اساس دسترسی‌های شما و وظایف تخصیص‌داده‌شده ساخته شده
              است.
            </p>
          </div>

          <Link
            href="/admin/tasks?status=open"
            className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:text-primary-hover"
          >
            همه وظایف
            <ArrowLeft size={14} />
          </Link>
        </div>

        {data.metrics.length === 0 ? (
          <p className="mt-5 rounded-xl border border-border bg-muted/50 p-4 text-xs leading-6 text-muted-foreground">
            برای نقش شما هنوز شاخص عملیاتی تعریف نشده است. با مدیر سیستم برای
            تخصیص دسترسی‌های موردنیاز هماهنگ کنید.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.metrics.map((metric) => {
              const Icon = metricIcon(metric.key)
              const tone = TONE_CLASSES[metric.tone]

              return (
                <Link
                  key={metric.key}
                  href={metric.href}
                  className={`flex items-center gap-3 rounded-xl border p-4 transition-colors hover:border-border-strong ${tone.box}`}
                >
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
                  >
                    <Icon size={20} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted-foreground">
                      {metric.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-1">
                      <span className="text-xl font-bold text-foreground">
                        {metric.value}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {metric.unit}
                      </span>
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {data.myTasks.length > 0 && (
        <section className="rounded-2xl border border-primary/20 bg-primary-soft/25 p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-foreground">کارهای من</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                وظایفی که مستقیماً به شما یا نقش شما تخصیص یافته است.
              </p>
            </div>

            <Link
              href="/admin/tasks?status=open"
              className="text-xs font-bold text-primary hover:text-primary-hover"
            >
              مشاهده همه
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {data.myTasks.map((task) => {
              const priority =
                TASK_PRIORITY_META[
                  task.priority as keyof typeof TASK_PRIORITY_META
                ] ?? TASK_PRIORITY_META.normal

              return (
                <Link
                  key={task.id}
                  href={`/admin/tasks/${task.id}`}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-border-strong"
                >
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${priority.dot}`} />

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-foreground">
                      {task.title}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      {taskTypeLabel(task.type)}
                      {task.dueDate
                        ? ` • مهلت ${formatJalaliDateTime(task.dueDate)}`
                        : ""}
                    </span>
                  </span>

                  {task.isOverdue && (
                    <span className="shrink-0 rounded-lg bg-danger-soft px-2 py-0.5 text-[10px] font-bold text-danger-strong">
                      تأخیر
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {data.taskGroups.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                وظایف عملیاتی بر اساس حوزه
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                هر بخش بر اساس دسترسی‌های نقش شما نمایش داده می‌شود.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {data.taskGroups.map((group) => (
              <div
                key={group.key}
                className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-foreground">{group.title}</h3>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                      {group.description}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary-strong">
                    {formatNumber(group.total)}
                  </span>
                </div>

                <div className="mt-4 flex-1 space-y-2">
                  {group.items.length === 0 ? (
                    <p className="rounded-xl border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
                      وظیفه بازی در این حوزه وجود ندارد.
                    </p>
                  ) : (
                    group.items.map((task) => {
                      const priority =
                        TASK_PRIORITY_META[
                          task.priority as keyof typeof TASK_PRIORITY_META
                        ] ?? TASK_PRIORITY_META.normal

                      return (
                        <Link
                          key={task.id}
                          href={`/admin/tasks/${task.id}`}
                          className="flex items-start gap-2 rounded-xl border border-border p-3 transition-colors hover:border-border-strong hover:bg-muted/40"
                        >
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${priority.dot}`}
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-foreground">
                              {task.title}
                            </span>
                            <span className="mt-1 block text-[10px] text-muted-foreground">
                              {priority.label}
                              {task.isOverdue ? " • دارای تأخیر" : ""}
                            </span>
                          </span>
                        </Link>
                      )
                    })
                  )}
                </div>

                <Link
                  href={group.href}
                  className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:text-primary-hover"
                >
                  مشاهده این حوزه
                  <ArrowLeft size={12} />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {data.queues.map((queue) => (
          <section
            key={queue.key}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-foreground">{queue.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {queue.description}
                </p>
              </div>

              <Link
                href={queue.href}
                className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-primary hover:text-primary-hover"
              >
                مشاهده
                <ArrowLeft size={13} />
              </Link>
            </div>

            <div className="mt-4 space-y-2">
              {queue.items.length === 0 ? (
                <p className="rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
                  {queue.emptyLabel}
                </p>
              ) : (
                queue.items.map((item) => {
                  const tone = item.tone
                    ? TONE_CLASSES[item.tone]
                    : null

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors hover:border-border-strong ${
                        tone ? tone.box : "border-border"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-foreground">
                          {item.title}
                        </span>
                        <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                          {item.meta}
                        </span>
                      </span>

                      <ArrowLeft
                        size={14}
                        className="shrink-0 text-muted-foreground"
                      />
                    </Link>
                  )
                })
              )}
            </div>
          </section>
        ))}
      </div>

      {data.activity.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-foreground">فعالیت کارکنان</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                آخرین اقدامات ثبت‌شده در پنل مدیریت.
              </p>
            </div>

            <Link
              href="/admin/audit-logs"
              className="flex items-center gap-1 text-[11px] font-bold text-primary hover:text-primary-hover"
            >
              سوابق حسابرسی
              <ArrowLeft size={13} />
            </Link>
          </div>

          <div className="mt-4 space-y-2">
            {data.activity.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <CheckCircle2
                    size={14}
                    className="shrink-0 text-success-strong"
                  />
                  <span className="truncate text-foreground">
                    {item.description ?? item.action}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground">
                  {item.adminName && <span>{item.adminName}</span>}
                  {item.createdAt && (
                    <span className="flex items-center gap-1">
                      <Clock size={11} />
                      {formatJalaliDateTime(item.createdAt)}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {data.metrics.length === 0 &&
        data.taskGroups.length === 0 &&
        data.queues.length === 0 && (
          <EmptyState
            icon={<ClipboardList size={24} />}
            title="داشبوردی برای نمایش وجود ندارد"
            description="دسترسی‌های نقش شما هنوز به بخش عملیاتی متصل نشده است."
          />
        )}
    </div>
  )
}
