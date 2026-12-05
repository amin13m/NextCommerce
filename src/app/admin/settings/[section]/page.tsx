import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  ArrowUpRight,
  ScrollText,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  SETTINGS_SECTIONS,
  getSettingsSection,
  isSettingsSectionId,
} from "@/app/feature/settings/defaults"
import { formatSettingValue } from "@/app/feature/settings/format"
import SettingsSectionForm from "@/app/feature/settings/components/SettingsSectionForm"
import {
  getSettingsHistory,
  getStoreSettings,
} from "@/app/feature/settings/service"
import { getRoles, getStaffList } from "@/app/feature/rbac/service"
import {
  formatJalaliDateTime,
  formatNumber,
} from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminSettingsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>
}) {
  const { section: sectionParam } = await params

  if (!isSettingsSectionId(sectionParam)) {
    notFound()
  }

  const section = getSettingsSection(sectionParam)

  const actor = await requirePermission("settings.view")
  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("settings.manage")

  const [values, history] = await Promise.all([
    getStoreSettings(),
    getSettingsHistory(30),
  ])

  const sectionHistory = history.filter(
    (item) => item.section === section.id
  )

  const canViewStaff =
    actor.isSuperAdmin || actor.permissions.includes("staff.view")
  const canViewRoles =
    actor.isSuperAdmin || actor.permissions.includes("roles.view")
  const canViewAudit =
    actor.isSuperAdmin || actor.permissions.includes("audit.view")

  const [roles, staff] = await Promise.all([
    section.kind === "staff" && canViewRoles
      ? getRoles()
      : Promise.resolve([]),
    section.kind === "staff" && canViewStaff
      ? getStaffList({ page: 1, pageSize: 1 })
      : Promise.resolve(null),
  ])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-hover"
        >
          <ArrowRight size={14} />
          تنظیمات فروشگاه
        </Link>
        <span>/</span>
        <span>{section.title}</span>
      </div>

      <PageHeader
        title={section.title}
        description={section.description}
        actions={
          <Badge variant={canManage ? "success" : "warning"}>
            {canManage ? "دسترسی ویرایش" : "فقط مشاهده"}
          </Badge>
        }
      />

      <nav className="flex gap-2 overflow-x-auto pb-1">
        {SETTINGS_SECTIONS.map((item) => {
          const active = item.id === section.id

          return (
            <Link
              key={item.id}
              href={`/admin/settings/${item.id}`}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                active
                  ? "border-primary/20 bg-primary-soft text-primary-strong"
                  : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
              }`}
            >
              {item.title}
            </Link>
          )
        })}
      </nav>

      {section.kind === "form" ? (
        <>
          {section.id === "payment" && (
            <div className="flex items-start gap-3 rounded-2xl border border-warning/20 bg-warning-soft px-4 py-3 text-xs leading-6 text-warning-strong">
              <ShieldCheck size={18} className="mt-0.5 shrink-0" />
              <p>
                محدوده مبلغ و فعال بودن هر روش در سمت سرور هنگام ثبت سفارش
                دوباره بررسی می‌شود؛ بنابراین درخواست مستقیم به روش غیرفعال
                رد خواهد شد. اسرار درگاه در پایگاه داده ذخیره نمی‌شود و فقط
                از متغیرهای محیطی سمت سرور خوانده می‌شود.
              </p>
            </div>
          )}

          {section.id === "shipping" && (
            <div className="rounded-2xl border border-warning/20 bg-warning-soft px-4 py-3 text-xs leading-6 text-warning-strong">
              در معماری فعلی هزینه ارسال در جمع سبد خرید و سفارش محاسبه
              نمی‌شود. فیلدهای این بخش صرفاً اطلاعات نمایشی و عملیاتی هستند
              و قاعده تجاری جدیدی ایجاد نمی‌کنند.
            </div>
          )}

          {section.id === "notifications" && (
            <div className="rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-xs leading-6 text-primary-strong">
              ترجیحات این بخش به‌صورت پایدار ذخیره می‌شوند. در نسخه فعلی
              سرویس ارسال ایمیل یا پیامک متصل نیست؛ اتصال آن در مرحله بعدی
              بدون تغییر معماری تنظیمات انجام می‌شود.
            </div>
          )}

          <Card>
            <CardContent>
              <SettingsSectionForm
                sectionId={section.id}
                fields={section.fields}
                values={values}
                canManage={canManage}
              />
            </CardContent>
          </Card>
        </>
      ) : section.kind === "staff" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                  <UserCog size={19} />
                </span>
                <div>
                  <h2 className="text-sm font-bold">کارکنان</h2>
                  <p className="text-xs text-muted-foreground">
                    {staff && canViewStaff
                      ? `${formatNumber(staff.total)} کارمند ثبت شده است.`
                      : "برای مشاهده فهرست کارکنان به مجوز staff.view نیاز است."}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-6 text-muted-foreground">
                کارکنان از حساب‌های مشتری استفاده می‌کنند و دسترسی آن‌ها
                مستقل از نقش نمایشی حساب، فقط از نقش‌های پایگاه داده و
                وضعیت staff profile می‌آید.
              </p>

              {canViewStaff ? (
                <Button asChild variant="outline" className="w-full">
                  <Link href="/admin/staff">
                    مدیریت کارکنان
                    <ArrowUpRight size={15} />
                  </Link>
                </Button>
              ) : (
                <Badge variant="warning">بدون مجوز مشاهده</Badge>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-soft text-info-strong">
                  <Users size={19} />
                </span>
                <div>
                  <h2 className="text-sm font-bold">نقش‌ها و دسترسی‌ها</h2>
                  <p className="text-xs text-muted-foreground">
                    {roles.length > 0
                      ? `${formatNumber(roles.length)} نقش تعریف شده است.`
                      : "برای مشاهده نقش‌ها به مجوز roles.view نیاز است."}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-6 text-muted-foreground">
                هر تغییر دسترسی، نشست کاربران آن نقش را می‌بندد و در سوابق
                حسابرسی ثبت می‌شود. نقش مدیر کل همیشه مالک همه دسترسی‌هاست.
              </p>

              {canViewRoles ? (
                <Button asChild variant="outline" className="w-full">
                  <Link href="/admin/settings/roles">
                    مدیریت نقش‌ها
                    <ArrowUpRight size={15} />
                  </Link>
                </Button>
              ) : (
                <Badge variant="warning">بدون مجوز مشاهده</Badge>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
                    <ScrollText size={19} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold">
                      سوابق تغییر تنظیمات
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      هر تغییر با مقدار قبلی، مقدار جدید، کاربر و زمان ثبت
                      می‌شود.
                    </p>
                  </div>
                </div>

                {canViewAudit && (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/admin/audit-logs">
                      سوابق کامل حسابرسی
                      <ArrowUpRight size={15} />
                    </Link>
                  </Button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
                  هنوز تغییری در تنظیمات ثبت نشده است.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {history.map((item) => (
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
      )}

      {section.kind === "form" && sectionHistory.length > 0 && (
        <Card>
          <CardContent className="space-y-3">
            <h2 className="text-sm font-bold">آخرین تغییرات این بخش</h2>

            <div className="divide-y divide-border">
              {sectionHistory.slice(0, 6).map((item) => (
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
          </CardContent>
        </Card>
      )}
    </div>
  )
}
