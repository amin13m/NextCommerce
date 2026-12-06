import Link from "next/link"

import { Bell, Check, CheckCheck, Clock, ExternalLink } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import {
  markAllCustomerNotificationsReadFormAction,
  markCustomerNotificationReadFormAction,
} from "@/app/feature/notifications/actions/customer"
import { notificationQuerySchema } from "@/app/feature/notifications/schema"
import { getCustomerNotifications } from "@/app/feature/notifications/customer-service"
import {
  NOTIFICATION_PRIORITY_META,
  notificationTypeLabel,
  type NotificationPriority,
} from "@/app/feature/notifications/types"
import Container from "@/components/layouts/Container"
import { Button, Card, CardContent, Select } from "@/components/ui"
import { formatJalaliDateTime } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function CustomerNotificationsPage({
  searchParams,
}: PageProps) {
  const user = await requireUser("/notifications")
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

  const result = await getCustomerNotifications(user.id, query)

  const statusQuery =
    query.status && query.status !== "all" ? `&status=${query.status}` : ""

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">اعلان‌های من</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {result.unreadCount.toLocaleString("fa-IR")} اعلان خوانده‌نشده از{" "}
              {result.total.toLocaleString("fa-IR")} اعلان.
            </p>
          </div>

          <form action={markAllCustomerNotificationsReadFormAction}>
            <Button type="submit" variant="outline" size="sm">
              <CheckCheck size={16} />
              خواندن همه
            </Button>
          </form>
        </div>

        <Card>
          <CardContent className="space-y-3">
            <form method="get" className="flex flex-wrap items-end gap-3">
              <div className="min-w-40 flex-1">
                <label htmlFor="status" className="mb-1 block text-xs">
                  وضعیت
                </label>
                <Select
                  id="status"
                  name="status"
                  defaultValue={query.status ?? "all"}
                >
                  <option value="all">همه اعلان‌ها</option>
                  <option value="unread">خوانده‌نشده</option>
                  <option value="read">خوانده‌شده</option>
                </Select>
              </div>

              <Button type="submit" variant="outline">
                اعمال فیلتر
              </Button>

              <Button asChild variant="ghost">
                <Link href="/notifications">حذف فیلتر</Link>
              </Button>
            </form>

            {result.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                <Bell className="mx-auto mb-3 h-6 w-6" />
                اعلانی برای نمایش وجود ندارد.
              </div>
            ) : (
              <div className="space-y-2">
                {result.items.map((item) => {
                  const priority =
                    NOTIFICATION_PRIORITY_META[
                      item.priority as NotificationPriority
                    ] ?? NOTIFICATION_PRIORITY_META.normal

                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-border bg-card p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${priority.dot}`}
                            />
                            <p className="font-semibold text-foreground">
                              {item.title}
                            </p>
                            {!item.isRead && (
                              <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">
                                جدید
                              </span>
                            )}
                          </div>

                          <p className="mt-3 line-clamp-3 text-sm leading-7 text-muted-foreground">
                            {item.body}
                          </p>

                          <p className="mt-3 flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock size={11} />
                            {formatJalaliDateTime(item.createdAt)} ·{" "}
                            {notificationTypeLabel(item.type)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.href && (
                            <Link
                              href={item.href}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary-soft px-2.5 py-1.5 text-[11px] font-semibold text-primary"
                            >
                              مشاهده
                              <ExternalLink size={12} />
                            </Link>
                          )}

                          {!item.isRead && (
                            <form action={markCustomerNotificationReadFormAction}>
                              <input
                                type="hidden"
                                name="notificationId"
                                value={item.id}
                              />
                              <Button type="submit" variant="ghost" size="sm">
                                <Check size={14} />
                                خوانده شد
                              </Button>
                            </form>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            {result.pageCount > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                {result.page > 1 ? (
                  <Link
                    href={`/notifications?page=${result.page - 1}${statusQuery}`}
                    className="text-primary"
                  >
                    صفحه قبل
                  </Link>
                ) : (
                  <span />
                )}

                <span className="text-muted-foreground">
                  صفحه {result.page.toLocaleString("fa-IR")} از{" "}
                  {result.pageCount.toLocaleString("fa-IR")}
                </span>

                {result.page < result.pageCount ? (
                  <Link
                    href={`/notifications?page=${result.page + 1}${statusQuery}`}
                    className="text-primary"
                  >
                    صفحه بعد
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </Container>
    </main>
  )
}
