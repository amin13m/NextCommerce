import Image from "next/image"
import Link from "next/link"

import { ImageIcon, Plus } from "lucide-react"

import { Button } from "@/components/ui"
import { EmptyState, PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BannerRowActions from "@/app/feature/banner/components/BannerRowActions"
import { getAdminBanners } from "@/app/feature/banner/service"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

const PLACEMENT_LABELS: Record<string, string> = {
  hero: "هدر اصلی",
  promotional: "بنر تبلیغاتی",
}

export default async function AdminContentPage() {
  const user = await requirePermission("content.view")
  const canManage = hasPermission(user, "content.manage")
  await assertModuleEnabled("content")

  const result = await getAdminBanners()

  return (
    <div className="space-y-6">
      <PageHeader
        title="محتوا و بنرها"
        description={`${formatNumber(result.total)} بنر ثبت شده است. بنر فعال هر جایگاه در صفحه اصلی نمایش داده می‌شود.`}
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/admin/content/new">
                <Plus size={16} />
                بنر جدید
              </Link>
            </Button>
          ) : null
        }
      />

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ImageIcon size={24} />}
          title="بنری ثبت نشده است"
          description="با ایجاد بنر، محتوای هدر یا بخش تبلیغاتی صفحه اصلی را مدیریت کنید."
          action={
            canManage ? (
              <Button asChild>
                <Link href="/admin/content/new">ایجاد بنر</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {result.items.map((banner) => (
            <article
              key={banner.id}
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            >
              <div className="relative aspect-[16/6] bg-muted">
                {banner.imageUrl ? (
                  <Image
                    src={banner.imageUrl}
                    alt={banner.title}
                    fill
                    unoptimized
                    sizes="600px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ImageIcon size={28} />
                  </div>
                )}
              </div>

              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-foreground">{banner.title}</h2>
                  <span className="rounded-lg bg-primary-soft px-2 py-1 text-[10px] font-bold text-primary-strong">
                    {PLACEMENT_LABELS[banner.placement]}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                      banner.isActive
                        ? "bg-success-soft text-success-strong"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {banner.isActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>

                {banner.subtitle && (
                  <p className="text-xs leading-6 text-muted-foreground">
                    {banner.subtitle}
                  </p>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
                  <span>ترتیب: {formatNumber(banner.sortOrder)}</span>
                  <span>شروع: {formatJalaliDateTime(banner.startsAt)}</span>
                  <span>پایان: {formatJalaliDateTime(banner.endsAt)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  {canManage && (
                    <>
                      <Link
                        href={`/admin/content/${banner.id}/edit`}
                        className="rounded-lg px-2 py-1 text-xs font-bold text-primary hover:text-primary-hover"
                      >
                        ویرایش
                      </Link>
                      <BannerRowActions
                        id={banner.id}
                        title={banner.title}
                        isActive={banner.isActive}
                      />
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
