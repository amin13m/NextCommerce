import Link from "next/link"

import {
  Plus,
  ShieldCheck,
  ShieldHalf,
  Users,
} from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import { PERMISSION_MODULES } from "@/app/feature/rbac/defaults"
import { getRoles } from "@/app/feature/rbac/service"
import type { RoleListItem } from "@/app/feature/rbac/types"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

const PERMISSION_MODULE_ORDER = Object.keys(PERMISSION_MODULES)

/*
 * Modules that exist in the permission catalog but are not part of the
 * editable permission matrix labels. Kept local so the matrix itself is
 * unchanged.
 */
const EXTRA_MODULE_LABELS: Record<string, string> = {
  discounts: "کدهای تخفیف",
  questions: "پرسش‌های محصولات",
  tags: "برچسب‌ها",
  content: "محتوا و بنرها",
  modules: "ماژول‌ها",
}

function permissionGroupLabels(role: RoleListItem): string[] {
  const modules = new Set(role.permissionModules)

  return PERMISSION_MODULE_ORDER.filter((module) => modules.has(module))
    .concat(
      role.permissionModules.filter(
        (module) => !(module in PERMISSION_MODULES)
      )
    )
    .map(
      (module) =>
        PERMISSION_MODULES[module] ?? EXTRA_MODULE_LABELS[module] ?? module
    )
}

export default async function AdminRolesPage() {
  const actor = await requirePermission("roles.view")
  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("roles.manage")

  const roles = await getRoles()

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="نقش‌ها و دسترسی‌ها"
        description={`${formatNumber(roles.length)} نقش در پایگاه داده تعریف شده است. دسترسی‌ها ماژولار و قابل ترکیب هستند.`}
        actions={
          canManage ? (
            <Button asChild>
              <Link href="/admin/settings/roles/new">
                <Plus size={16} />
                نقش جدید
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-primary/15 bg-primary-soft px-3 py-2.5 text-xs leading-6 text-primary-strong sm:items-center sm:gap-3 sm:px-4 sm:py-3">
        <ShieldCheck size={18} className="shrink-0" />
        نقش‌ها در پایگاه داده ذخیره می‌شوند. هر تغییر دسترسی، نشست
        کاربران آن نقش را می‌بندد و در سوابق حسابرسی ثبت می‌شود. نقش مدیر
        کل همیشه مالک تمام دسترسی‌هاست.
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-right">
            <thead>
              <tr className="bg-muted/70 text-xs text-muted-foreground">
                <th className="px-5 py-4 font-semibold">نقش</th>
                <th className="px-5 py-4 font-semibold">نوع</th>
                <th className="px-5 py-4 font-semibold">دسترسی‌ها</th>
                <th className="px-5 py-4 font-semibold">کارکنان فعال</th>
                <th className="px-5 py-4 font-semibold">عملیات</th>
              </tr>
            </thead>

            <tbody>
              {roles.map((role) => (
                <tr
                  key={role.id}
                  className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          role.isSuperAdmin
                            ? "bg-danger-soft text-danger-strong"
                            : "bg-primary-soft text-primary-strong"
                        }`}
                      >
                        {role.isSuperAdmin ? (
                          <ShieldCheck size={18} />
                        ) : (
                          <ShieldHalf size={18} />
                        )}
                      </span>

                      <div className="min-w-0">
                        <Link
                          href={`/admin/settings/roles/${role.id}`}
                          className="block truncate font-semibold text-primary hover:text-primary-hover"
                        >
                          {role.name}
                        </Link>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                          {role.key}
                        </p>

                        {role.description && (
                          <p className="mt-1 max-w-[360px] text-[10px] leading-5 text-muted-foreground">
                            {role.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                        role.isSuperAdmin
                          ? "bg-danger-soft text-danger-strong"
                          : role.isSystem
                            ? "bg-primary-soft text-primary-strong"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {role.isSuperAdmin
                        ? "مدیر کل"
                        : role.isSystem
                          ? "سیستمی"
                          : "سفارشی"}
                    </span>
                  </td>

                  <td className="px-5 py-4 font-semibold text-foreground">
                    {role.isSuperAdmin
                      ? "همه"
                      : formatNumber(role.permissionCount)}
                  </td>

                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Users size={14} />
                      {formatNumber(role.activeUserCount)}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <Link
                      href={`/admin/settings/roles/${role.id}`}
                      className="rounded-lg text-xs font-bold text-primary hover:text-primary-hover"
                    >
                      {canManage && !role.isSuperAdmin
                        ? "ویرایش"
                        : "مشاهده"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2 lg:hidden">
        {roles.map((role) => {
          const groupLabels = permissionGroupLabels(role)
          const visibleGroups = groupLabels.slice(0, 4)
          const hiddenGroupCount = groupLabels.length - visibleGroups.length

          return (
            <article
              key={role.id}
              className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            >
              <div className="p-3.5">
                <div className="flex items-start gap-2.5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      role.isSuperAdmin
                        ? "bg-danger-soft text-danger-strong"
                        : "bg-primary-soft text-primary-strong"
                    }`}
                  >
                    {role.isSuperAdmin ? (
                      <ShieldCheck size={17} />
                    ) : (
                      <ShieldHalf size={17} />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                      <Link
                        href={`/admin/settings/roles/${role.id}`}
                        className="min-w-0 break-words text-sm font-bold leading-6 text-primary hover:text-primary-hover"
                      >
                        {role.name}
                      </Link>

                      <span
                        className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                          role.isSuperAdmin
                            ? "bg-danger-soft text-danger-strong"
                            : role.isSystem
                              ? "bg-primary-soft text-primary-strong"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {role.isSuperAdmin
                          ? "مدیر کل"
                          : role.isSystem
                            ? "سیستمی"
                            : "سفارشی"}
                      </span>
                    </div>

                    <p className="mt-0.5 break-all font-mono text-[10px] leading-5 text-muted-foreground">
                      {role.key}
                    </p>
                  </div>
                </div>

                {role.description && (
                  <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-muted-foreground">
                    {role.description}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span>
                    دسترسی‌ها:{" "}
                    <b className="font-bold text-foreground">
                      {role.isSuperAdmin
                        ? "همه"
                        : formatNumber(role.permissionCount)}
                    </b>
                  </span>

                  <span className="inline-flex items-center gap-1">
                    <Users size={12} />
                    {formatNumber(role.activeUserCount)} کارمند فعال
                  </span>
                </div>

                <div className="mt-2.5 rounded-xl border border-border bg-muted/30 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-semibold text-muted-foreground">
                      خلاصه دسترسی‌ها
                    </span>

                    {!role.isSuperAdmin && (
                      <span className="font-bold text-foreground">
                        {formatNumber(groupLabels.length)} گروه
                      </span>
                    )}
                  </div>

                  {role.isSuperAdmin ? (
                    <p className="mt-1 text-[11px] font-semibold text-danger-strong">
                      دسترسی کامل به همه بخش‌های پنل
                    </p>
                  ) : groupLabels.length === 0 ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      هنوز دسترسی‌ای تخصیص نیافته است.
                    </p>
                  ) : (
                    <>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {visibleGroups.map((label) => (
                          <span
                            key={label}
                            className="max-w-full break-words rounded-lg bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
                          >
                            {label}
                          </span>
                        ))}

                        {hiddenGroupCount > 0 && (
                          <span className="rounded-lg bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            +{formatNumber(hiddenGroupCount)}
                          </span>
                        )}
                      </div>

                      {hiddenGroupCount > 0 && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer list-none text-[10px] font-semibold text-primary [&::-webkit-details-marker]:hidden">
                            نمایش همه گروه‌ها
                          </summary>

                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {groupLabels.map((label) => (
                              <span
                                key={`all-${label}`}
                                className="max-w-full break-words rounded-lg bg-card px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        </details>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="border-t border-border bg-muted/20 px-3.5 py-2">
                <Link
                  href={`/admin/settings/roles/${role.id}`}
                  className="flex h-9 items-center justify-center rounded-xl border border-border bg-card text-xs font-bold text-primary transition-colors hover:bg-muted"
                >
                  {canManage && !role.isSuperAdmin
                    ? "ویرایش نقش و دسترسی‌ها"
                    : "مشاهده دسترسی‌ها"}
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
