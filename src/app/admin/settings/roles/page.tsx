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
import { getRoles } from "@/app/feature/rbac/service"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminRolesPage() {
  const actor = await requirePermission("roles.view")
  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("roles.manage")

  const roles = await getRoles()

  return (
    <div className="space-y-6">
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

      <div className="flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-soft px-4 py-3 text-xs leading-6 text-primary-strong">
        <ShieldCheck size={18} className="shrink-0" />
        نقش‌ها در پایگاه داده ذخیره می‌شوند. هر تغییر دسترسی، نشست
        کاربران آن نقش را می‌بندد و در سوابق حسابرسی ثبت می‌شود. نقش مدیر
        کل همیشه مالک تمام دسترسی‌هاست.
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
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
    </div>
  )
}
