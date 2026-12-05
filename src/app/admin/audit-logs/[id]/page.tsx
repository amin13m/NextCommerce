import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  CalendarClock,
  ScrollText,
  ShieldCheck,
  UserRound,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { Card, CardContent } from "@/components/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { getAuditLogDetail } from "@/app/feature/audit/service"
import { formatJalaliDateTime } from "@/lib/format"

export const dynamic = "force-dynamic"

function prettyMetadata(value: string | null): string {
  if (!value) return "—"

  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

export default async function AuditLogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("audit.view")

  const { id } = await params
  const logId = Number(id)

  if (!Number.isInteger(logId) || logId <= 0) {
    notFound()
  }

  const log = await getAuditLogDetail(logId)

  if (!log) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`رکورد حسابرسی #${log.id}`}
        description={`ثبت شده در ${formatJalaliDateTime(log.createdAt)}`}
        actions={
          <Link
            href="/admin/audit-logs"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          >
            بازگشت به سوابق
            <ArrowRight size={15} />
          </Link>
        }
      />

      <div className="flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-xs leading-6 text-primary-strong">
        <ShieldCheck size={18} className="shrink-0" />
        این رکورد بخشی از سابقه حسابرسی مدیران است و از طریق رابط کاربری
        قابل ویرایش نیست.
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">جزئیات رویداد</h2>
            </div>

            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">عملیات</dt>
                <dd className="mt-1 font-mono text-sm font-bold" dir="ltr">
                  {log.action}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">موجودیت</dt>
                <dd className="mt-1 font-semibold">
                  {log.entity}
                  {log.entityId !== null && ` #${log.entityId}`}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">شناسه مدیر</dt>
                <dd className="mt-1 font-mono font-semibold">
                  #{log.adminId}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3">
                <dt className="text-muted-foreground">زمان ثبت</dt>
                <dd className="mt-1 font-semibold">
                  {formatJalaliDateTime(log.createdAt)}
                </dd>
              </div>

              <div className="rounded-xl border border-border bg-muted/30 p-3 sm:col-span-2">
                <dt className="text-muted-foreground">شرح</dt>
                <dd className="mt-1 font-semibold leading-6">
                  {log.description ?? "—"}
                </dd>
              </div>
            </dl>

            <div>
              <p className="mb-2 text-xs font-bold text-foreground">
                فراداده
              </p>

              <pre
                dir="ltr"
                className="max-h-[420px] overflow-auto rounded-xl border border-border bg-muted/40 p-4 text-left font-mono text-[11px] leading-6 text-foreground"
              >
                {prettyMetadata(log.metadata)}
              </pre>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-primary" />
              <h2 className="font-bold">مدیر مسئول</h2>
            </div>

            <div>
              <p className="text-sm font-bold">
                {log.adminName ?? "نامشخص"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                ID #{log.adminId}
              </p>
            </div>

            <div className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formatJalaliDateTime(log.createdAt)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
