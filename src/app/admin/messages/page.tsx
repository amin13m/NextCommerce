import Link from "next/link"

import { Inbox, Search } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import { getAdminMessages } from "@/app/feature/message/service"
import type { MessageStatus } from "@/app/feature/message/types"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const STATUS_META: Record<MessageStatus, { label: string; badge: string }> = {
  new: { label: "جدید", badge: "bg-warning-soft text-warning-strong" },
  open: { label: "در حال بررسی", badge: "bg-primary-soft text-primary-strong" },
  replied: { label: "پاسخ داده‌شده", badge: "bg-success-soft text-success-strong" },
  closed: { label: "بسته", badge: "bg-muted text-muted-foreground" },
}

export default async function AdminMessagesPage({ searchParams }: PageProps) {
  await requirePermission("messages.view")
  await assertModuleEnabled("messages")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const status = (first(params.status) ?? "all") as MessageStatus | "all"
  const page = Number(first(params.page) ?? 1)

  const result = await getAdminMessages({
    search: search || undefined,
    status,
    page: Number.isFinite(page) && page > 0 ? page : 1,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="پیام‌ها و پشتیبانی"
        description={`${formatNumber(result.total)} پیام ثبت شده — ${formatNumber(
          result.counts.new
        )} پیام جدید.`}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {(
          [
            ["new", "جدید"],
            ["open", "در حال بررسی"],
            ["replied", "پاسخ داده‌شده"],
            ["closed", "بسته"],
          ] as Array<[keyof typeof result.counts, string]>
        ).map(([key, label]) => (
          <div
            key={key}
            className="rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <p className="text-[11px] text-muted-foreground">{label}</p>
            <p className="mt-2 text-xl font-bold text-foreground">
              {formatNumber(result.counts[key])}
            </p>
          </div>
        ))}
      </div>

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1fr_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی پیام
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام، ایمیل، موضوع یا متن"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>
          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="new">جدید</option>
            <option value="open">در حال بررسی</option>
            <option value="replied">پاسخ داده‌شده</option>
            <option value="closed">بسته</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/messages">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Inbox size={24} />}
          title="پیامی یافت نشد"
          description="پیام‌های ارسال‌شده از فرم تماس در این بخش نمایش داده می‌شوند."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">فرستنده</th>
                  <th className="px-5 py-4 font-semibold">موضوع</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">مسئول</th>
                  <th className="px-5 py-4 font-semibold">پاسخ‌ها</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((item) => {
                  const meta = STATUS_META[item.status]

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/messages/${item.id}`}
                          className="font-bold text-primary hover:text-primary-hover"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 text-[10px] text-muted-foreground" dir="ltr">
                          {item.email}
                        </p>
                      </td>
                      <td className="max-w-[260px] px-5 py-4">
                        <p className="truncate font-semibold text-foreground">
                          {item.subject}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {item.assignedName ?? "بدون مسئول"}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {formatNumber(item.replyCount)}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalaliDateTime(item.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/messages"
              query={{
                search: search || undefined,
                status: status === "all" ? undefined : status,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
