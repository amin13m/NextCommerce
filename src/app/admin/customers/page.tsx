import Link from "next/link"

import {
  Search,
  Users,
} from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"

import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"

import { getAdminCustomers } from "@/app/feature/customer/service"
import { customerListQuerySchema } from "@/app/feature/customer/schema"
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

export default async function AdminCustomersPage({
  searchParams,
}: PageProps) {
  await requirePermission("customers.view")

  const params = await searchParams

  const parsed = customerListQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const result = await getAdminCustomers(query)
  const search = query.search ?? ""
  const status = query.status ?? "all"

  return (
    <div className="space-y-6">
      <PageHeader
        title="مشتریان"
        description={`${formatNumber(result.total)} مشتری ثبت‌نام‌شده است.`}
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی مشتری
          </label>

          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام یا ایمیل مشتری"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت حساب
          </label>

          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/customers">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Users size={24} />}
          title="مشتری‌ای یافت نشد"
          description="با فیلترهای انتخاب‌شده مشتری‌ای وجود ندارد."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">مشتری</th>
                  <th className="px-5 py-4 font-semibold">سفارش‌ها</th>
                  <th className="px-5 py-4 font-semibold">مجموع خرید</th>
                  <th className="px-5 py-4 font-semibold">آخرین سفارش</th>
                  <th className="px-5 py-4 font-semibold">عضویت</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((customer) => (
                  <tr
                    key={customer.id}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-strong">
                          {customer.name.charAt(0)}
                        </span>

                        <div className="min-w-0">
                          <Link
                            href={`/admin/customers/${customer.id}`}
                            className="block truncate font-semibold text-primary hover:text-primary-hover"
                          >
                            {customer.name}
                          </Link>

                          <p className="mt-1 truncate text-[10px] text-muted-foreground">
                            {customer.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 font-semibold text-foreground">
                      {formatNumber(customer.orderCount)}
                    </td>

                    <td className="px-5 py-4 font-bold text-foreground">
                      {formatPrice(customer.totalSpent)}
                      <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                        تومان
                      </span>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {formatJalali(customer.lastOrderAt)}
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {formatJalali(customer.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          customer.isActive
                            ? "bg-success-soft text-success-strong"
                            : "bg-danger-soft text-danger-strong"
                        }`}
                      >
                        {customer.isActive ? "فعال" : "غیرفعال"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <Link
                        href={`/admin/customers/${customer.id}`}
                        className="rounded-lg text-xs font-bold text-primary hover:text-primary-hover"
                      >
                        جزئیات
                      </Link>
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
              basePath="/admin/customers"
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
