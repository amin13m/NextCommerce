import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  History,
  ShieldCheck,
  UserCog,
  UserRound,
} from "lucide-react"

import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  getRoles,
  getStaffDetail,
} from "@/app/feature/rbac/service"
import StaffRolesForm from "@/app/feature/rbac/components/StaffRolesForm"
import StaffStatusButton from "@/app/feature/rbac/components/StaffStatusButton"
import { formatJalali, formatJalaliDateTime } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminStaffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const actor = await requirePermission("staff.view")

  const { id } = await params
  const userId = Number(id)

  if (!Number.isInteger(userId) || userId <= 0) {
    notFound()
  }

  const [detail, roles] = await Promise.all([
    getStaffDetail(userId),
    getRoles(),
  ])

  if (!detail) {
    notFound()
  }

  const manageSuperAdmin = actor.isSuperAdmin
  const canManage =
    manageSuperAdmin || actor.permissions.includes("staff.manage")
  const isSelf = actor.id === userId

  const statusLabel = !detail.staff.isStaff
    ? "هنوز کارمند نیست"
    : !detail.staff.isActive
      ? "دسترسی غیرفعال"
      : detail.activeRoleIds.length === 0
        ? "بدون نقش"
        : "فعال"

  const statusClass = !detail.staff.isStaff
    ? "bg-muted text-muted-foreground"
    : !detail.staff.isActive
      ? "bg-danger-soft text-danger-strong"
      : detail.activeRoleIds.length === 0
        ? "bg-warning-soft text-warning-strong"
        : "bg-success-soft text-success-strong"

  const activeRoleNames = detail.history
    .filter((item) => item.isActive)
    .map((item) => item.roleName)

  return (
    <div className="space-y-6">
      <PageHeader
        title={detail.user.name}
        description={`${detail.user.email} — عضویت از ${formatJalali(
          detail.user.createdAt
        )}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {detail.staff.isStaff && canManage && (
              <StaffStatusButton
                userId={detail.user.id}
                name={detail.user.name}
                isActive={detail.staff.isActive}
                disabled={isSelf}
              />
            )}

            <Link
              href="/admin/staff"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              بازگشت
              <ArrowRight size={15} />
            </Link>
          </div>
        }
      />

      {isSelf && (
        <div className="rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs leading-6 text-warning-strong">
          شما در حال مشاهده حساب خودتان هستید. برای جلوگیری از قفل‌شدن
          حساب، تغییر نقش و وضعیت دسترسی خودتان مسدود است. این تغییرات
          باید توسط مدیر کل دیگر انجام شود.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <UserCog size={16} />
            <span className="text-xs">وضعیت کارمند</span>
          </div>

          <span
            className={`mt-3 inline-block rounded-lg px-2.5 py-1.5 text-xs font-bold ${statusClass}`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck size={16} />
            <span className="text-xs">نقش‌های فعال</span>
          </div>

          <p className="mt-3 text-sm font-bold text-foreground">
            {activeRoleNames.length > 0
              ? activeRoleNames.join("، ")
              : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <UserRound size={16} />
            <span className="text-xs">وضعیت حساب مشتری</span>
          </div>

          <span
            className={`mt-3 inline-block rounded-lg px-2.5 py-1.5 text-xs font-bold ${
              detail.user.isActive
                ? "bg-success-soft text-success-strong"
                : "bg-danger-soft text-danger-strong"
            }`}
          >
            {detail.user.isActive ? "فعال" : "غیرفعال"}
          </span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <History size={16} />
            <span className="text-xs">سابقه کارمند</span>
          </div>

          <p className="mt-3 text-sm font-bold text-foreground">
            {detail.staff.isStaff
              ? formatJalali(detail.staff.createdAt)
              : "بدون سابقه"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="space-y-4 xl:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">تخصیص نقش‌ها</h2>

            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              چند نقش می‌توانند هم‌زمان به یک کارمند اختصاص یابند. دسترسی
              مؤثر، اجتماع دسترسی‌های همه نقش‌های فعال است.
            </p>

            <div className="mt-5">
              {canManage ? (
                <StaffRolesForm
                  userId={detail.user.id}
                  roles={roles.map((role) => ({
                    id: role.id,
                    key: role.key,
                    name: role.name,
                    isSuperAdmin: role.isSuperAdmin,
                  }))}
                  activeRoleIds={detail.activeRoleIds}
                  canManageSuperAdmin={manageSuperAdmin}
                  isSelf={isSelf}
                />
              ) : (
                <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs leading-6 text-muted-foreground">
                  برای تغییر نقش‌ها به دسترسی «مدیریت کارکنان» نیاز دارید.
                </div>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b border-border p-5">
              <h2 className="font-bold text-foreground">
                تاریخچه تخصیص نقش‌ها
              </h2>

              <span className="text-xs text-muted-foreground">
                {detail.history.length.toLocaleString("fa-IR")} رکورد
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right">
                <thead>
                  <tr className="bg-muted/70 text-xs text-muted-foreground">
                    <th className="px-5 py-4 font-semibold">نقش</th>
                    <th className="px-5 py-4 font-semibold">وضعیت</th>
                    <th className="px-5 py-4 font-semibold">تخصیص</th>
                    <th className="px-5 py-4 font-semibold">لغو</th>
                  </tr>
                </thead>

                <tbody>
                  {detail.history.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-8 text-center text-xs text-muted-foreground"
                      >
                        هنوز نقشی به این کاربر تخصیص نیافته است.
                      </td>
                    </tr>
                  )}

                  {detail.history.map((item) => (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-foreground">
                          {item.roleName}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {item.roleKey}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                            item.isActive
                              ? "bg-success-soft text-success-strong"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {item.isActive ? "فعال" : "لغو شده"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        <p>{formatJalaliDateTime(item.assignedAt)}</p>
                        <p className="mt-0.5 text-[10px]">
                          توسط {item.assignedByName ?? "سیستم"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {item.revokedAt ? (
                          <>
                            <p>{formatJalaliDateTime(item.revokedAt)}</p>
                            <p className="mt-0.5 text-[10px]">
                              توسط {item.revokedByName ?? "سیستم"}
                            </p>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">حساب کاربری</h2>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">شناسه</dt>
                <dd className="font-semibold text-foreground">
                  {detail.user.id.toLocaleString("fa-IR")}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">ایمیل</dt>
                <dd className="min-w-0 truncate font-semibold text-foreground">
                  {detail.user.email}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">تلفن</dt>
                <dd className="font-semibold text-foreground">
                  {detail.user.phone ?? "—"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">نقش قدیمی</dt>
                <dd className="font-mono text-[10px] font-semibold text-muted-foreground">
                  {detail.user.role}
                </dd>
              </div>
            </dl>
          </div>

          {!detail.staff.isStaff && (
            <div className="rounded-2xl border border-primary/15 bg-primary-soft p-5 text-xs leading-6 text-primary-strong">
              این کاربر یک مشتری است. با انتخاب نقش و ذخیره، پروفایل کارمند
              برای او ساخته می‌شود و حساب مشتری و تاریخچه خریدش حفظ
              می‌شود.
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
