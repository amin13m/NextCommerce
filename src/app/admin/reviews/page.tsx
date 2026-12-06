import Link from "next/link"

import { MessageSquare, Search, Star } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import ReviewRowActions from "@/app/feature/review/components/ReviewRowActions"
import {
  getAdminReviews,
  getAdminReviewStats,
} from "@/app/feature/review/service"
import type { ReviewStatus } from "@/app/feature/review/types"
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

const statusMeta: Record<
  ReviewStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "در انتظار",
    className: "bg-warning-soft text-warning-strong",
  },
  approved: {
    label: "تأییدشده",
    className: "bg-success-soft text-success-strong",
  },
  rejected: {
    label: "ردشده",
    className: "bg-danger-soft text-danger-strong",
  },
}

export default async function AdminReviewsPage({ searchParams }: PageProps) {
  const user = await requirePermission("reviews.view")
  /* Moderation and deletion are separate permissions, so are their controls. */
  const canModerate = hasPermission(user, "reviews.update")
  const canDelete = hasPermission(user, "reviews.delete")
  await assertModuleEnabled("reviews")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const status = (first(params.status) ?? "all") as ReviewStatus | "all"
  const page = Number(first(params.page) ?? 1)

  const [result, stats] = await Promise.all([
    getAdminReviews({
      search: search || undefined,
      status,
      page: Number.isFinite(page) && page > 0 ? page : 1,
    }),
    getAdminReviewStats(),
  ])

  return (
    <div className="space-y-6">
      <PageHeader
        title="نظرات و امتیازها"
        description="بازبینی نظرات ثبت‌شده و تأیید یا رد آن‌ها پیش از نمایش در فروشگاه."
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "کل نظرات", value: stats.total },
          { label: "در انتظار بازبینی", value: stats.pending },
          { label: "تأییدشده", value: stats.approved },
          { label: "میانگین امتیاز", value: stats.averageRating },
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
            جستجوی نظر
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام مشتری، ایمیل، محصول یا متن نظر"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>
          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="pending">در انتظار</option>
            <option value="approved">تأییدشده</option>
            <option value="rejected">ردشده</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/reviews">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} />}
          title="نظری یافت نشد"
          description="با فیلترهای انتخاب‌شده نظری وجود ندارد."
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
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-foreground">
                        {item.userName}
                      </span>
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
                    </div>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          size={15}
                          className={
                            index < item.rating
                              ? "fill-warning text-warning"
                              : "text-border"
                          }
                        />
                      ))}
                      <span className="mr-1 text-xs font-semibold text-muted-foreground">
                        {formatNumber(item.rating)} از ۵
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3 rounded-xl bg-muted/40 p-3 text-sm leading-7 text-foreground">
                  {item.comment?.trim() || "بدون متن"}
                </p>

                {item.moderationNote && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    یادداشت بازبینی: {item.moderationNote}
                  </p>
                )}

                <div className="mt-4 border-t border-border pt-4">
                  {(canModerate || canDelete) && (
                    <ReviewRowActions
                      id={item.id}
                      status={item.status}
                      canModerate={canModerate}
                      canDelete={canDelete}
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
              basePath="/admin/reviews"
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
