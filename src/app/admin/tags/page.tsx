import Link from "next/link"

import { Hash, Search } from "lucide-react"

import { Button, Input } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import TagRowActions from "@/app/feature/tag/components/TagRowActions"
import {
  getAllTagsForMerge,
  getAdminTags,
} from "@/app/feature/tag/admin-service"
import { formatJalali, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminTagsPage({ searchParams }: PageProps) {
  const user = await requirePermission("tags.view")
  const canManage = hasPermission(user, "tags.manage")
  await assertModuleEnabled("tags")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const page = Number(first(params.page) ?? 1)

  const [result, allTags] = await Promise.all([
    getAdminTags(search || undefined, Number.isFinite(page) && page > 0 ? page : 1),
    getAllTagsForMerge(),
  ])

  return (
    <div className="space-y-6">
      <PageHeader
        title="برچسب‌ها"
        description={`${formatNumber(result.total)} برچسب ثبت شده است. برچسب‌ها در جستجو و فیلتر محصولات استفاده می‌شوند.`}
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی برچسب
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام یا اسلاگ برچسب"
            className="pr-10"
          />
        </div>

        <Button type="submit" variant="outline">
          جستجو
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/tags">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Hash size={24} />}
          title="برچسبی یافت نشد"
          description="برچسب‌ها هنگام ایجاد یا ویرایش محصول از فیلد برچسب‌ها ساخته می‌شوند."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">برچسب</th>
                  <th className="px-5 py-4 font-semibold">اسلاگ</th>
                  <th className="px-5 py-4 font-semibold">استفاده</th>
                  <th className="px-5 py-4 font-semibold">تاریخ ایجاد</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((tag) => (
                  <tr
                    key={tag.id}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4 font-bold text-foreground">
                      {tag.name}
                    </td>
                    <td className="px-5 py-4 text-muted-foreground" dir="ltr">
                      {tag.slug}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          tag.usageCount > 0
                            ? "bg-primary-soft text-primary-strong"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {formatNumber(tag.usageCount)} محصول
                      </span>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatJalali(tag.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      {canManage && (
                        <TagRowActions
                          id={tag.id}
                          name={tag.name}
                          usageCount={tag.usageCount}
                          others={allTags.filter((item) => item.id !== tag.id)}
                        />
                      )}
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
              basePath="/admin/tags"
              query={{ search: search || undefined }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
