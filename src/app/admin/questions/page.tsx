import Link from "next/link"

import { MessageSquare, Search } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import AdminQuestionRowActions from "@/app/feature/question/components/AdminQuestionRowActions"
import {
  getAdminQuestions,
  getQuestionAnswerHistoryMap,
} from "@/app/feature/question/service"
import type {
  QuestionListQuery,
  QuestionStatus,
} from "@/app/feature/question/types"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const statusMeta: Record<
  QuestionStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "در انتظار پاسخ",
    className: "bg-warning-soft text-warning-strong",
  },
  answered: {
    label: "پاسخ داده شده",
    className: "bg-success-soft text-success-strong",
  },
  closed: {
    label: "بسته شده",
    className: "bg-muted text-muted-foreground",
  },
}

export default async function AdminQuestionsPage({ searchParams }: PageProps) {
  const user = await requirePermission("questions.view")
  const canManage = hasPermission(user, "questions.manage")
  await assertModuleEnabled("questions")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const status = (first(params.status) ?? "all") as QuestionStatus | "all"
  const page = Number(first(params.page) ?? 1)

  const query: QuestionListQuery = {
    search: search || undefined,
    status,
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }

  const result = await getAdminQuestions(query)
  const historyMap = await getQuestionAnswerHistoryMap(
    result.items.map((item) => item.id)
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="پرسش و پاسخ محصولات"
        description="پاسخ به پرسش مشتریان، ویرایش پاسخ‌ها و مدیریت وضعیت پرسش‌ها."
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "کل پرسش‌ها", value: result.total },
          { label: "در انتظار پاسخ", value: result.pendingCount },
          { label: "پاسخ داده شده", value: result.answeredCount },
          { label: "تعداد صفحه", value: result.pageCount },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <p className="text-[11px] text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-xl font-bold text-foreground">
              {formatNumber(item.value)}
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
            جستجوی پرسش
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام مشتری، ایمیل، محصول یا متن پرسش"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>
          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="pending">در انتظار پاسخ</option>
            <option value="answered">پاسخ داده شده</option>
            <option value="closed">بسته شده</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/questions">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} />}
          title="پرسشی یافت نشد"
          description="با فیلترهای انتخاب‌شده پرسشی وجود ندارد."
        />
      ) : (
        <div className="space-y-3">
          {result.items.map((item) => {
            const meta = statusMeta[item.status]

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/customers/${item.userId}`}
                        className="font-bold text-foreground hover:text-primary"
                      >
                        {item.userName}
                      </Link>
                      <span
                        className="text-[10px] text-muted-foreground"
                        dir="ltr"
                      >
                        {item.userEmail}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="font-semibold text-primary hover:text-primary-hover"
                      >
                        {item.productName}
                      </Link>
                      <span className="h-1 w-1 rounded-full bg-border" />
                      <span>{formatJalaliDateTime(item.createdAt)}</span>

                      {item.answeredByName && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-border" />
                          <span>پاسخ‌دهنده: {item.answeredByName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <p className="mt-3 rounded-xl bg-muted/40 p-3 text-sm leading-7 text-foreground">
                  {item.question}
                </p>

                {item.answer && (
                  <p className="mt-2 rounded-xl border border-success-soft bg-success-soft/30 p-3 text-sm leading-7 text-foreground">
                    <span className="font-semibold">پاسخ فعلی: </span>
                    {item.answer}
                  </p>
                )}

                <div className="mt-4 border-t border-border pt-4">
                  {canManage && (
                    <AdminQuestionRowActions
                      id={item.id}
                      status={item.status}
                      answer={item.answer}
                      history={historyMap.get(item.id) ?? []}
                    />
                  )}
                </div>
              </article>
            )
          })}

          <div className="border-t border-border pt-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/questions"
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
