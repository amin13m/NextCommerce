import Link from "next/link"
import { ArrowLeft, CreditCard, Search } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"

import { adminPaymentQuerySchema } from "@/app/feature/payment/schema"
import { getAdminPayments } from "@/app/feature/payment/service"
import {
  PAYMENT_STATUSES,
  PAYMENT_STATUS_META,
  type PaymentStatus,
} from "@/app/feature/payment/types"
import { formatJalali, formatNumber, formatPrice } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const providerLabels: Record<string, string> = {
  cod: "پرداخت در محل",
  mock: "درگاه آزمایشی",
}

export default async function AdminPaymentsPage({ searchParams }: PageProps) {
  await requirePermission("payments.view")

  const params = await searchParams

  const parsed = adminPaymentQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    provider: first(params.provider),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const result = await getAdminPayments(query)

  const search = query.search ?? ""
  const status = query.status ?? "all"
  const provider = query.provider ?? ""

  return (
    <div className="space-y-6">
      <PageHeader
        title="پرداخت‌ها"
        description={`${formatNumber(result.total)} تراکنش ثبت شده است.`}
        actions={
          <span className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-xs font-bold text-warning-strong">
            درگاه آزمایشی — بدون تراکنش واقعی
          </span>
        }
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1fr_200px_200px_auto_auto]"
      >
        <div>
          <label htmlFor="search" className="sr-only">
            جستجوی پرداخت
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
              placeholder="نام مشتری، ایمیل، شماره سفارش یا شناسه تراکنش"
              className="pr-10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت پرداخت
          </label>

          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>

            {PAYMENT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {PAYMENT_STATUS_META[item].label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="provider" className="sr-only">
            درگاه پرداخت
          </label>

          <Select id="provider" name="provider" defaultValue={provider}>
            <option value="">همه درگاه‌ها</option>

            {result.providers.map((item) => (
              <option key={item} value={item}>
                {providerLabels[item] ?? item}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/payments">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<CreditCard size={24} />}
          title="پرداختی یافت نشد"
          description="با فیلترهای انتخاب‌شده تراکنشی وجود ندارد. فیلترها را تغییر دهید."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">شناسه</th>
                  <th className="px-5 py-4 font-semibold">سفارش</th>
                  <th className="px-5 py-4 font-semibold">مشتری</th>
                  <th className="px-5 py-4 font-semibold">مبلغ</th>
                  <th className="px-5 py-4 font-semibold">درگاه</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((payment) => {
                  const meta = PAYMENT_STATUS_META[payment.status]

                  return (
                    <tr
                      key={payment.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4 font-bold text-primary">
                        <Link
                          href={`/admin/payments/${payment.id}`}
                          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                        >
                          #{payment.id}
                        </Link>
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/orders/${payment.orderId}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          #ORD-{payment.orderId}
                        </Link>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-foreground">
                          {payment.customerName}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {payment.customerEmail}
                        </p>
                      </td>

                      <td className="px-5 py-4 font-bold text-foreground">
                        {formatPrice(payment.amount)}
                        <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                          تومان
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {providerLabels[payment.gateway] ?? payment.gateway}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalali(payment.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/payments/${payment.id}`}
                          className="inline-flex items-center gap-1 rounded-lg text-xs font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                        >
                          جزئیات
                          <ArrowLeft size={14} />
                        </Link>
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
              basePath="/admin/payments"
              query={{
                search: query.search,
                status:
                  status === "all" ? undefined : (status as PaymentStatus),
                provider: provider || undefined,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
