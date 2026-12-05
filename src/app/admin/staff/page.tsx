import Link from "next/link"

import { Search, UserCog, UserPlus } from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { getStaffCandidates, getStaffList } from "@/app/feature/rbac/service"
import { staffListQuerySchema } from "@/app/feature/rbac/schema"
import { formatJalali, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function statusMeta(item: {
  isActive: boolean
  profileActive: boolean
  staffActive: boolean
}) {
  if (!item.isActive) {
    return {
      label: "حساب غیرفعال",
      className: "bg-danger-soft text-danger-strong",
    }
  }

  if (!item.profileActive) {
    return {
      label: "دسترسی غیرفعال",
      className: "bg-danger-soft text-danger-strong",
    }
  }

  if (!item.staffActive) {
    return {
      label: "بدون نقش",
      className: "bg-warning-soft text-warning-strong",
    }
  }

  return {
    label: "فعال",
    className: "bg-success-soft text-success-strong",
  }
}

export default async function AdminStaffPage({
  searchParams,
}: PageProps) {
  const actor = await requirePermission("staff.view")
  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("staff.manage")

  const params = await searchParams

  const parsed = staffListQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const candidateSearch = (first(params.candidate) ?? "").trim()

  const [result, candidates] = await Promise.all([
    getStaffList(query),
    candidateSearch.length >= 2
      ? getStaffCandidates(candidateSearch)
      : Promise.resolve([]),
  ])

  const search = query.search ?? ""
  const status = query.status ?? "all"

  return (
    <div className="space-y-6">
      <PageHeader
        title="کارکنان"
        description={`${formatNumber(result.total)} کارمند ثبت شده است. نقش‌ها از حساب مشتری موجود استفاده می‌کنند و تاریخچه خرید حفظ می‌شود.`}
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی کارمند
          </label>

          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام یا ایمیل کارمند"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت دسترسی
          </label>

          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال / بدون نقش</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/staff">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<UserCog size={24} />}
          title="کارمندی یافت نشد"
          description="برای شروع، یک مشتری موجود را از بخش پایین جستجو و به او نقش بدهید."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">کارمند</th>
                  <th className="px-5 py-4 font-semibold">نقش‌های فعال</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">عضویت</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((item) => {
                  const meta = statusMeta(item)

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-strong">
                            {item.name.charAt(0)}
                          </span>

                          <div className="min-w-0">
                            <Link
                              href={`/admin/staff/${item.id}`}
                              className="block truncate font-semibold text-primary hover:text-primary-hover"
                            >
                              {item.name}
                            </Link>
                            <p className="mt-1 truncate text-[10px] text-muted-foreground">
                              {item.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {item.roleNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.roleNames.map((role) => (
                              <span
                                key={role}
                                className="rounded-lg bg-primary-soft px-2 py-1 text-[10px] font-bold text-primary-strong"
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-2.5 py-1.5 font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalali(item.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/staff/${item.id}`}
                          className="rounded-lg text-xs font-bold text-primary hover:text-primary-hover"
                        >
                          {canManage ? "مدیریت" : "مشاهده"}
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
              basePath="/admin/staff"
              query={{
                search: query.search,
                status: status === "all" ? undefined : status,
              }}
            />
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <UserPlus size={18} className="text-primary" />
          <h2 className="font-bold text-foreground">
            افزودن کارمند از میان مشتریان
          </h2>
        </div>

        <p className="mt-2 max-w-2xl text-xs leading-6 text-muted-foreground">
          حساب مشتری موجود را جستجو کنید. با باز کردن صفحه مدیریت،
          می‌توانید نقش‌های او را تعیین کنید. حساب و تاریخچه خرید مشتری
          حفظ می‌شود.
        </p>

        <form
          method="get"
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <label htmlFor="candidate" className="sr-only">
              جستجوی مشتری
            </label>

            <Search
              size={17}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />

            <Input
              id="candidate"
              name="candidate"
              defaultValue={candidateSearch}
              placeholder="نام یا ایمیل مشتری (حداقل ۲ کاراکتر)"
              className="pr-10"
            />
          </div>

          <Button type="submit" variant="outline">
            جستجو
          </Button>
        </form>

        {candidateSearch.length >= 2 && (
          <div className="mt-5 overflow-hidden rounded-xl border border-border">
            {candidates.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                مشتری بدون نقش با این مشخصات پیدا نشد.
              </p>
            ) : (
              <table className="w-full min-w-[600px] text-right">
                <thead>
                  <tr className="bg-muted/70 text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-semibold">مشتری</th>
                    <th className="px-4 py-3 font-semibold">سفارش‌ها</th>
                    <th className="px-4 py-3 font-semibold">عملیات</th>
                  </tr>
                </thead>

                <tbody>
                  {candidates.map((candidate) => (
                    <tr
                      key={candidate.id}
                      className="border-t border-border text-xs"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">
                          {candidate.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          {candidate.email}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {formatNumber(candidate.orderCount)} سفارش
                      </td>

                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/staff/${candidate.id}`}
                          className="rounded-lg text-xs font-bold text-primary hover:text-primary-hover"
                        >
                          {canManage ? "تخصیص نقش" : "مشاهده"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
