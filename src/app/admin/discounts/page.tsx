import Link from "next/link"

import { Plus, Search, TicketPercent } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import CouponRowActions from "@/app/feature/coupon/components/CouponRowActions"
import CopyCouponCode from "@/app/feature/coupon/components/CopyCouponCode"
import { couponListQuerySchema } from "@/app/feature/coupon/schema"
import { getAdminCoupons } from "@/app/feature/coupon/service"
import {
  formatJalali,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminDiscountsPage({
  searchParams,
}: PageProps) {
  const user = await requirePermission("discounts.view")
  const canManage = hasPermission(user, "discounts.manage")
  await assertModuleEnabled("discounts")

  const params = await searchParams
  const parsed = couponListQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const result = await getAdminCoupons(query)
  const search = query.search ?? ""
  const status = query.status ?? "all"

  return (
    <div className="space-y-6">
      <PageHeader
        title="کدهای تخفیف"
        description={`${formatNumber(result.total)} کد تخفیف ثبت شده است.`}
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/admin/discounts/new">
                <Plus size={16} />
                کد تخفیف جدید
              </Link>
            </Button>
          ) : null
        }
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1fr_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی کد تخفیف
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="کد یا توضیح"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>
          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
            <option value="expired">منقضی</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/discounts">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<TicketPercent size={24} />}
          title="کد تخفیفی یافت نشد"
          description="با فیلترهای انتخاب‌شده کدی وجود ندارد. یک کد تخفیف جدید ایجاد کنید."
          action={
            canManage ? (
              <Button asChild>
                <Link href="/admin/discounts/new">ایجاد کد تخفیف</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">کد</th>
                  <th className="px-5 py-4 font-semibold">درصد</th>
                  <th className="px-5 py-4 font-semibold">حداقل سفارش</th>
                  <th className="px-5 py-4 font-semibold">استفاده</th>
                  <th className="px-5 py-4 font-semibold">تخفیف کل</th>
                  <th className="px-5 py-4 font-semibold">انقضا</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((item) => {
                  const unusable = item.isExpired || !item.isActive

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/admin/discounts/${item.id}`}
                            className="select-all rounded-md bg-muted/60 px-2 py-1 font-mono font-bold text-primary hover:text-primary-hover"
                            dir="ltr"
                          >
                            {item.code}
                          </Link>
                          <CopyCouponCode code={item.code} />
                        </div>
                        {item.description && (
                          <p className="mt-1 max-w-[220px] truncate text-[10px] text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 font-bold text-foreground">
                        {formatNumber(item.percent)}٪
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {item.minOrderAmount > 0
                          ? `${formatPrice(item.minOrderAmount)} تومان`
                          : "بدون حداقل"}
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatNumber(item.usageCount)}
                        {item.maxUsage !== null
                          ? ` / ${formatNumber(item.maxUsage)}`
                          : ""}
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatPrice(item.totalDiscount)} تومان
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalali(item.expiresAt)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${
                            unusable
                              ? "bg-muted text-muted-foreground"
                              : "bg-success-soft text-success-strong"
                          }`}
                        >
                          {item.isExpired
                            ? "منقضی"
                            : item.isActive
                              ? "فعال"
                              : "غیرفعال"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-1">
                          <Link
                            href={`/admin/discounts/${item.id}`}
                            className="rounded-lg px-2 py-1 text-xs font-bold text-primary hover:text-primary-hover"
                          >
                            جزئیات
                          </Link>
                          {canManage && (
                            <>
                              <Link
                                href={`/admin/discounts/${item.id}/edit`}
                                className="rounded-lg px-2 py-1 text-xs font-bold text-foreground hover:bg-muted"
                              >
                                ویرایش
                              </Link>
                              <CouponRowActions
                                id={item.id}
                                isActive={item.isActive}
                              />
                            </>
                          )}
                        </div>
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
              basePath="/admin/discounts"
              query={{
                search: query.search,
                status: status === "all" ? undefined : status,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
