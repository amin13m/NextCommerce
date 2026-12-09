import Link from "next/link"

import {
  CalendarDays,
  Mail,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
} from "lucide-react"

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
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="کارکنان"
        description={`${formatNumber(result.total)} کارمند ثبت شده است. نقش‌ها از حساب مشتری موجود استفاده می‌کنند و تاریخچه خرید حفظ می‌شود.`}
      />

      <form
        method="get"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-3 shadow-sm sm:grid-cols-[1fr_200px_auto_auto] sm:gap-3 sm:p-4"
      >
        <div className="relative col-span-2 sm:col-span-1">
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

        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="status" className="sr-only">
            وضعیت دسترسی
          </label>

          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال / بدون نقش</option>
          </Select>
        </div>

        <div className="col-span-2 grid grid-cols-1 gap-2 sm:contents">
          <Button type="submit" variant="outline">
            اعمال فیلتر
          </Button>

          <Button asChild variant="ghost">
            <Link href="/admin/staff">پاک کردن</Link>
          </Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<UserCog size={24} />}
          title="کارمندی یافت نشد"
          description="برای شروع، یک مشتری موجود را از بخش پایین جستجو و به او نقش بدهید."
        />
      ) : (
        <div className="space-y-2 sm:space-y-3">
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:block">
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
          </div>

          <div className="space-y-2 lg:hidden">
            {result.items.map((item) => {
              const meta = statusMeta(item)

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-border bg-card p-3.5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-strong">
                      {item.name.charAt(0)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                        <Link
                          href={`/admin/staff/${item.id}`}
                          className="min-w-0 break-words text-sm font-bold leading-6 text-primary hover:text-primary-hover"
                        >
                          {item.name}
                        </Link>

                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <p className="mt-0.5 flex items-start gap-1 text-[11px] leading-5 text-muted-foreground">
                        <Mail size={12} className="mt-1 shrink-0" />
                        <span className="min-w-0 break-all">
                          {item.email}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1">
                    {item.roleNames.length > 0 ? (
                      item.roleNames.map((role) => (
                        <span
                          key={role}
                          className="max-w-full break-words rounded-lg bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary-strong"
                        >
                          {role}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-lg bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        بدون نقش تخصیص‌یافته
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border pt-2.5 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={12} />
                      عضویت: {formatJalali(item.createdAt)}
                    </span>

                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck size={12} />
                      {formatNumber(item.roleNames.length)} نقش فعال
                    </span>
                  </div>

                  <Link
                    href={`/admin/staff/${item.id}`}
                    className="mt-2.5 flex h-10 items-center justify-center rounded-xl border border-border text-xs font-bold text-primary transition-colors hover:bg-muted"
                  >
                    {canManage ? "مدیریت دسترسی‌ها" : "مشاهده پروفایل"}
                  </Link>
                </article>
              )
            })}
          </div>

          <div className="rounded-2xl border border-border bg-card p-2.5 sm:p-4">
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

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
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

          <Button type="submit" variant="outline" className="w-full sm:w-auto">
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
              <>
                <div className="hidden lg:block">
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
                </div>

                <div className="space-y-2 p-2 lg:hidden">
                  {candidates.map((candidate) => (
                    <div
                      key={candidate.id}
                      className="rounded-xl border border-border bg-card p-3"
                    >
                      <p className="break-words text-sm font-semibold text-foreground">
                        {candidate.name}
                      </p>
                      <p className="mt-0.5 break-all text-[10px] text-muted-foreground">
                        {candidate.email}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          {formatNumber(candidate.orderCount)} سفارش
                        </span>
                        <Link
                          href={`/admin/staff/${candidate.id}`}
                          className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-bold text-primary transition-colors hover:bg-muted"
                        >
                          {canManage ? "تخصیص نقش" : "مشاهده"}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
