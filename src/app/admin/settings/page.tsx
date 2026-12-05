import Link from "next/link"

import type { LucideIcon } from "lucide-react"
import {
  Bell,
  Boxes,
  ClipboardList,
  CreditCard,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  Truck,
  UserCog,
} from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { SETTINGS_SECTIONS } from "@/app/feature/settings/defaults"
import { formatSettingValue } from "@/app/feature/settings/format"
import { getSettingsOverview } from "@/app/feature/settings/service"
import type { SettingsSectionId } from "@/app/feature/settings/types"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

const SECTION_ICONS: Record<SettingsSectionId, LucideIcon> = {
  general: Settings,
  store: Store,
  payment: CreditCard,
  shipping: Truck,
  order: ClipboardList,
  inventory: Boxes,
  staff: UserCog,
  notifications: Bell,
  security: ShieldCheck,
  audit: ScrollText,
}

export default async function AdminSettingsPage() {
  const actor = await requirePermission("settings.view")
  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("settings.manage")

  const overview = await getSettingsOverview()

  const stats = [
    {
      label: "وضعیت فروشگاه",
      value: overview.storeOpen ? "باز" : "بسته",
      hint: overview.storeOpen
        ? "ثبت سفارش جدید فعال است"
        : "ثبت سفارش جدید مسدود است",
      tone: overview.storeOpen
        ? "bg-success-soft text-success-strong"
        : "bg-danger-soft text-danger-strong",
    },
    {
      label: "روش‌های پرداخت فعال",
      value: formatNumber(overview.enabledPaymentMethods.length),
      hint:
        overview.enabledPaymentMethods.length > 0
          ? overview.enabledPaymentMethods.join("، ")
          : "هیچ روش پرداختی فعال نیست",
      tone: "bg-primary-soft text-primary-strong",
    },
    {
      label: "آستانه کم‌موجودی",
      value: `${formatNumber(overview.lowStockThreshold)} عدد`,
      hint: "در داشبورد و صفحه موجودی اعمال می‌شود",
      tone: "bg-warning-soft text-warning-strong",
    },
    {
      label: "تنظیمات تغییر‌یافته",
      value: formatNumber(overview.configuredCount),
      hint: `از ${formatNumber(
        SETTINGS_SECTIONS.reduce(
          (total, section) => total + section.fields.length,
          0
        )
      )} تنظیم قابل ویرایش`,
      tone: "bg-info-soft text-info-strong",
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="تنظیمات فروشگاه"
        description="پیکربندی پایدار و قابل حسابرسی فروشگاه، پرداخت، ارسال، سفارش، انبار و امنیت."
        actions={
          <Badge variant={canManage ? "success" : "warning"}>
            {canManage ? "دسترسی ویرایش" : "فقط مشاهده"}
          </Badge>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-xs leading-6 text-primary-strong">
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
        <p>
          تنظیمات در پایگاه داده ذخیره می‌شوند. مقدار قبلی و جدید هر تغییر
          همراه با کاربر، زمان و بخش مربوطه ثبت می‌شود و روش‌های پرداخت
          غیرفعال در سمت سرور نیز مسدود می‌شوند. سفارش‌ها و پرداخت‌های
          تاریخی با تغییر تنظیمات بی‌اعتبار نمی‌شوند.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {stat.label}
              </span>

              <span
                className={`h-2.5 w-2.5 rounded-full ${stat.tone}`}
              />
            </div>

            <p className="mt-3 text-2xl font-bold text-foreground">
              {stat.value}
            </p>

            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              {stat.hint}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {SETTINGS_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section.id]

          return (
            <Link
              key={section.id}
              href={`/admin/settings/${section.id}`}
              className="group rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong transition group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon size={20} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-foreground">
                      {section.title}
                    </h2>

                    {section.kind === "form" ? (
                      <Badge variant="primary">
                        {formatNumber(section.fields.length)} تنظیم
                      </Badge>
                    ) : (
                      <Badge variant="warning">داشبورد</Badge>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-6 text-muted-foreground">
                    {section.description}
                  </p>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                آخرین تغییرات تنظیمات
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {overview.lastUpdatedAt
                  ? `آخرین تغییر: ${formatJalaliDateTime(
                      overview.lastUpdatedAt
                    )}${
                      overview.lastUpdatedByName
                        ? ` توسط ${overview.lastUpdatedByName}`
                        : ""
                    }`
                  : "هنوز تغییری نسبت به مقادیر پیش‌فرض ثبت نشده است."}
              </p>
            </div>

            <Button asChild variant="outline" size="sm">
              <Link href="/admin/settings/audit">مشاهده سوابق</Link>
            </Button>
          </div>

          {overview.recentHistory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
              سابقه‌ای برای نمایش وجود ندارد.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {overview.recentHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatSettingValue(item.previousValue)} ←{" "}
                      {formatSettingValue(item.newValue)}
                    </p>
                  </div>

                  <div className="text-left text-[11px] text-muted-foreground">
                    <p>{item.changedByName ?? "سیستم"}</p>
                    <p>{formatJalaliDateTime(item.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
