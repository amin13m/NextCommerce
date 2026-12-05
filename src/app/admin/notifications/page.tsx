import Link from "next/link"

import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
} from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  markAllNotificationsReadFormAction,
  markNotificationReadFormAction,
} from "@/app/feature/notifications/actions/update"
import { notificationQuerySchema } from "@/app/feature/notifications/schema"
import { getNotifications } from "@/app/feature/notifications/service"
import {
  NOTIFICATION_PRIORITY_META,
  notificationTypeLabel,
  type NotificationPriority,
} from "@/app/feature/notifications/types"
import {
  formatJalaliDateTime,
  formatNumber,
} from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminNotificationsPage({
  searchParams,
}: PageProps) {
  const user = await requirePermission("notifications.view")
  const params = await searchParams

  const parsed = notificationQuerySchema.safeParse({
    status: first(params.status),
    type: first(params.type),
    priority: first(params.priority),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const result = await getNotifications(user, query)

  return (
    <div className="space-y-6">
      <PageHeader
        title="مرکز اعلان‌ها"
        description={`${formatNumber(result.unreadCount)} اعلان خوانده‌نشده از ${formatNumber(result.total)} اعلان قابل دسترسی. اعلان‌ها بر اساس نقش و مالکیت فیلتر شده‌اند.`}
        actions={
          <form action={markAllNotificationsReadFormAction}>
            <Button type="submit" variant="outline">
              <CheckCheck size={16} />
              علامت‌گذاری همه به‌عنوان خوانده‌شده
            </Button>
          </form>
        }
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-4"
      >
        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت خواندن
          </label>
          <Select id="status" name="status" defaultValue={query.status ?? "all"}>
            <option value="all">همه اعلان‌ها</option>
            <option value="unread">خوانده‌نشده</option>
            <option value="read">خوانده‌شده</option>
          </Select>
        </div>

        <div>
          <label htmlFor="type" className="sr-only">
            نوع اعلان
          </label>
          <Input
            id="type"
            name="type"
            defaultValue={query.type ?? ""}
            placeholder="نوع اعلان (مثلاً order.created)"
          />
        </div>

        <div>
          <label htmlFor="priority" className="sr-only">
            اولویت
          </label>
          <Select
            id="priority"
            name="priority"
            defaultValue={query.priority ?? "all"}
          >
            <option value="all">همه اولویت‌ها</option>
            <option value="urgent">فوری</option>
            <option value="high">بالا</option>
            <option value="normal">معمولی</option>
            <option value="low">کم</option>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button type="submit" variant="outline" className="flex-1">
            اعمال فیلتر
          </Button>
          <Button asChild variant="ghost">
            <Link href="/admin/notifications">پاک کردن</Link>
          </Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} />}
          title="اعلانی یافت نشد"
          description="با فیلترهای انتخاب‌شده اعلانی وجود ندارد یا همه اعلان‌ها خوانده شده‌اند."
        />
      ) : (
        <div className="space-y-3">
          {result.items.map((item) => {
            const priority =
              NOTIFICATION_PRIORITY_META[
                item.priority as NotificationPriority
              ]
            const content = (
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${priority.dot}`} />
                  <p className="font-bold text-foreground">{item.title}</p>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${priority.badge}`}
                  >
                    {priority.label}
                  </span>
                  <span className="rounded-lg bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {notificationTypeLabel(item.type)}
                  </span>
                  {item.recipientRoleName && (
                    <span className="rounded-lg bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary-strong">
                      نقش: {item.recipientRoleName}
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-7 text-muted-foreground">
                  {item.body}
                </p>

                <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock size={12} />
                  {formatJalaliDateTime(item.createdAt)}
                </p>
              </div>
            )

            return (
              <article
                key={item.id}
                className={`flex flex-wrap items-start gap-4 rounded-2xl border p-4 shadow-sm sm:p-5 ${
                  item.isRead
                    ? "border-border bg-card"
                    : "border-primary/25 bg-primary-soft/40"
                }`}
              >
                {item.href ? (
                  <Link
                    href={item.href}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    {content}
                    <ExternalLink
                      size={16}
                      className="mt-1 shrink-0 text-primary"
                    />
                  </Link>
                ) : (
                  content
                )}

                {!item.isRead && (
                  <form action={markNotificationReadFormAction}>
                    <input
                      type="hidden"
                      name="notificationId"
                      value={item.id}
                    />
                    <Button type="submit" size="sm" variant="outline">
                      <Check size={14} />
                      خوانده شد
                    </Button>
                  </form>
                )}
              </article>
            )
          })}

          <div className="rounded-2xl border border-border bg-card p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/notifications"
              query={{
                status:
                  query.status && query.status !== "all"
                    ? query.status
                    : undefined,
                type: query.type || undefined,
                priority:
                  query.priority && query.priority !== "all"
                    ? query.priority
                    : undefined,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
