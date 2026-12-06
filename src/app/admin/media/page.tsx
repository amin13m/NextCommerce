import Image from "next/image"
import Link from "next/link"

import { ImageIcon, Search } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import {
  CleanupOrphansButton,
  MediaDeleteButton,
} from "@/app/feature/media/components/MediaActions"
import MediaUploadForm from "@/app/feature/media/components/MediaUploadForm"
import { getMediaLibrary } from "@/app/feature/media/admin-service"
import type {
  MediaTypeFilter,
  MediaUsageFilter,
} from "@/app/feature/media/admin-types"
import { formatJalali, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const TYPE_LABELS: Record<string, string> = {
  product_image: "تصویر محصول",
  category_image: "تصویر دسته‌بندی",
  brand_logo: "لوگوی برند",
  banner_image: "تصویر بنر",
  hero_image: "تصویر هدر",
  profile_image: "تصویر پروفایل",
  review_image: "تصویر نظر",
  payment_proof: "رسید پرداخت",
}

export default async function AdminMediaPage({ searchParams }: PageProps) {
  const user = await requirePermission("media.view")
  const canUpload = hasPermission(user, "media.upload")
  const canDelete = hasPermission(user, "media.delete")
  await assertModuleEnabled("media")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const mediaType = (first(params.mediaType) ?? "all") as MediaTypeFilter
  const usage = (first(params.usage) ?? "all") as MediaUsageFilter
  const page = Number(first(params.page) ?? 1)

  const result = await getMediaLibrary({
    search: search || undefined,
    mediaType,
    usage,
    page: Number.isFinite(page) && page > 0 ? page : 1,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="کتابخانه رسانه"
        description={`${formatNumber(result.counts.total)} فایل، ${formatNumber(
          result.counts.used
        )} در استفاده و ${formatNumber(result.counts.orphan)} بدون استفاده.`}
        actions={
          canDelete ? (
            <CleanupOrphansButton orphanCount={result.counts.orphan} />
          ) : null
        }
      />

      {canUpload && <MediaUploadForm />}

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1fr_200px_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی فایل
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام فایل"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="mediaType" className="sr-only">
            نوع رسانه
          </label>
          <Select id="mediaType" name="mediaType" defaultValue={mediaType}>
            <option value="all">همه انواع</option>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="usage" className="sr-only">
            وضعیت استفاده
          </label>
          <Select id="usage" name="usage" defaultValue={usage}>
            <option value="all">همه</option>
            <option value="used">در استفاده</option>
            <option value="orphan">بدون استفاده</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/media">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ImageIcon size={24} />}
          title="فایلی یافت نشد"
          description="با فیلترهای انتخاب‌شده فایلی وجود ندارد."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {result.items.map((item) => (
              <article
                key={item.id}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="relative block aspect-square bg-muted"
                >
                  <Image
                    src={item.url}
                    alt={item.originalName}
                    fill
                    unoptimized
                    sizes="200px"
                    className="object-cover"
                  />
                </a>

                <div className="space-y-2 p-3">
                  <p
                    className="truncate text-xs font-semibold text-foreground"
                    title={item.originalName}
                  >
                    {item.originalName}
                  </p>

                  <p className="text-[10px] text-muted-foreground">
                    {TYPE_LABELS[item.mediaType] ?? item.mediaType}
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{formatJalali(item.createdAt)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        item.usageCount > 0
                          ? "bg-success-soft text-success-strong"
                          : "bg-warning-soft text-warning-strong"
                      }`}
                    >
                      {item.usageCount > 0
                        ? `${formatNumber(item.usageCount)} استفاده`
                        : "بدون استفاده"}
                    </span>
                  </div>

                  {canDelete && (
                    <MediaDeleteButton
                      id={item.id}
                      usageCount={item.usageCount}
                    />
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="border-t border-border pt-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/media"
              query={{
                search: search || undefined,
                mediaType: mediaType === "all" ? undefined : mediaType,
                usage: usage === "all" ? undefined : usage,
              }}
            />
          </div>
        </>
      )}
    </div>
  )
}
