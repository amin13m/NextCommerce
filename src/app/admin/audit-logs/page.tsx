import Link from "next/link"

import { ArrowLeft, ScrollText, Search, ShieldCheck } from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { getAuditLogs } from "@/app/feature/audit/service"
import { auditLogQuerySchema } from "@/app/feature/audit/schema"
import AuditCleanupForm from "@/app/feature/audit/components/AuditCleanupForm"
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

export default async function AuditLogsPage({
  searchParams,
}: PageProps) {
  // Independent authorization on every read, not just hidden navigation.
  const user = await requirePermission("audit.view")
  const canCleanup = hasPermission(user, "audit.cleanup")

  const params = await searchParams

  const parsed = auditLogQuerySchema.safeParse({
    search: first(params.search),
    action: first(params.action),
    entity: first(params.entity),
    from: first(params.from),
    to: first(params.to),
    page: first(params.page),
  })

  const query = parsed.success ? parsed.data : { page: 1 }
  const result = await getAuditLogs(query)

  const search = query.search ?? ""
  const action = query.action ?? "all"
  const entity = query.entity ?? "all"

  return (
    <div className="space-y-6">
      <PageHeader
        title="سوابق حسابرسی"
        description={`${formatNumber(result.total)} رویداد مدیریتی ثبت شده است. دسترسی فقط برای مدیر کل.`}
      />

      <div className="flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-xs leading-6 text-primary-strong">
        <ShieldCheck size={18} className="shrink-0" />
        این بخش فقط برای مدیر کل قابل مشاهده است. هر جستجو، مشاهده و
        پاک‌سازی در همین سوابق ثبت می‌شود.
      </div>

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-6"
      >
        <div className="sm:col-span-2">
          <label htmlFor="search" className="sr-only">
            جستجوی سوابق
          </label>

          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />

            <Input
              id="search"
              name="search"
              defaultValue={search}
              placeholder="مدیر، عملیات، موجودیت، شناسه یا شرح"
              className="pr-10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="action" className="sr-only">
            نوع عملیات
          </label>

          <Select id="action" name="action" defaultValue={action}>
            <option value="all">همه عملیات‌ها</option>

            {result.actions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="entity" className="sr-only">
            موجودیت
          </label>

          <Select id="entity" name="entity" defaultValue={entity}>
            <option value="all">همه موجودیت‌ها</option>

            {result.entities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="from" className="sr-only">
            از تاریخ
          </label>

          <Input id="from" name="from" type="date" defaultValue={query.from} />
        </div>

        <div>
          <label htmlFor="to" className="sr-only">
            تا تاریخ
          </label>

          <Input id="to" name="to" type="date" defaultValue={query.to} />
        </div>

        <div className="flex gap-2 sm:col-span-2 xl:col-span-6">
          <Button type="submit" variant="outline">
            اعمال فیلتر
          </Button>

          <Button asChild variant="ghost">
            <Link href="/admin/audit-logs">پاک کردن</Link>
          </Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={24} />}
          title="رکوردی یافت نشد"
          description="با فیلترهای انتخاب‌شده سابقه حسابرسی وجود ندارد."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">شناسه</th>
                  <th className="px-5 py-4 font-semibold">مدیر</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                  <th className="px-5 py-4 font-semibold">موجودیت</th>
                  <th className="px-5 py-4 font-semibold">شرح</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">جزئیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4 font-mono text-muted-foreground">
                      #{item.id}
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-foreground">
                        {item.adminName ?? "—"}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        #{item.adminId}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className="rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[10px] font-semibold text-foreground">
                        {item.action}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {item.entity}
                      {item.entityId !== null && (
                        <span className="mr-1 font-mono">
                          #{item.entityId}
                        </span>
                      )}
                    </td>

                    <td className="max-w-[280px] px-5 py-4 text-muted-foreground">
                      <p className="line-clamp-2">
                        {item.description ?? "—"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                      {formatJalaliDateTime(item.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <Link
                        href={`/admin/audit-logs/${item.id}`}
                        className="inline-flex items-center gap-1 rounded-lg text-xs font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                      >
                        مشاهده

                      </Link><ArrowLeft size={14} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/audit-logs"
              query={{
                search: query.search,
                action: action === "all" ? undefined : action,
                entity: entity === "all" ? undefined : entity,
                from: query.from,
                to: query.to,
              }}
            />
          </div>
        </div>
      )}

      {canCleanup && (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <ScrollText size={18} className="text-primary" />
          <h2 className="font-bold text-foreground">
            پاک‌سازی سوابق قدیمی
          </h2>
        </div>

        <p className="mt-2 max-w-2xl text-xs leading-6 text-muted-foreground">
          فقط رکوردهای قدیمی‌تر از تاریخ برش حذف می‌شوند. شواهد پاک‌سازی در
          جدول جداگانه و غیرقابل‌حذف نگهداری می‌شود و رکورد خود پاک‌سازی هرگز
          پاک نمی‌شود.
        </p>

        <div className="mt-5 max-w-xl">
          <AuditCleanupForm />
        </div>
      </section>
      )}
    </div>
  )
}
