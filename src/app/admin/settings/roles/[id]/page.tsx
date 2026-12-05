import Link from "next/link"
import { notFound } from "next/navigation"

import { ArrowRight, ShieldCheck, Users } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  getRoleDetail,
  getRoleManagementContext,
} from "@/app/feature/rbac/service"
import DeleteRoleButton from "@/app/feature/rbac/components/DeleteRoleButton"
import RoleForm from "@/app/feature/rbac/components/RoleForm"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function AdminRoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  if (id === "new") {
    const actor = await requirePermission("roles.manage")
    const context = await getRoleManagementContext()

    return (
      <div className="space-y-6">
        <PageHeader
          title="نقش جدید"
          description="نام، کلید و ماتریس دسترسی نقش سفارشی را تعیین کنید."
          actions={
            <Link
              href="/admin/settings/roles"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              بازگشت
              <ArrowRight size={15} />
            </Link>
          }
        />

        <RoleForm
          mode="create"
          groups={context.groups}
          canEdit={actor.isSuperAdmin || actor.permissions.includes("roles.manage")}
        />
      </div>
    )
  }

  const roleId = Number(id)

  if (!Number.isInteger(roleId) || roleId <= 0) {
    notFound()
  }

  const actor = await requirePermission("roles.view")

  const [role, context] = await Promise.all([
    getRoleDetail(roleId),
    getRoleManagementContext(),
  ])

  if (!role) {
    notFound()
  }

  const canManage =
    actor.isSuperAdmin || actor.permissions.includes("roles.manage")
  const canEdit =
    canManage &&
    !role.isSuperAdmin &&
    (!role.isSystem || actor.isSuperAdmin)

  return (
    <div className="space-y-6">
      <PageHeader
        title={role.name}
        description={`کلید نقش: ${role.key} — ${formatNumber(role.activeUserCount)} کارمند فعال`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage && !role.isSystem && (
              <DeleteRoleButton
                roleId={role.id}
                roleName={role.name}
              />
            )}

            <Link
              href="/admin/settings/roles"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              بازگشت
              <ArrowRight size={15} />
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck size={16} />
            <span className="text-xs">نوع نقش</span>
          </div>

          <p className="mt-3 text-sm font-bold text-foreground">
            {role.isSuperAdmin
              ? "مدیر کل (همه دسترسی‌ها)"
              : role.isSystem
                ? "نقش سیستمی"
                : "نقش سفارشی"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck size={16} />
            <span className="text-xs">تعداد دسترسی</span>
          </div>

          <p className="mt-3 text-sm font-bold text-foreground">
            {role.isSuperAdmin
              ? "همه دسترسی‌ها"
              : formatNumber(role.permissionCount)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users size={16} />
            <span className="text-xs">کارکنان فعال</span>
          </div>

          <p className="mt-3 text-sm font-bold text-foreground">
            {formatNumber(role.activeUserCount)}
          </p>
        </div>
      </div>

      {!canEdit && canManage && role.isSystem && !role.isSuperAdmin && (
        <div className="rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs leading-6 text-warning-strong">
          نقش‌های سیستمی فقط توسط مدیر کل قابل ویرایش هستند.
        </div>
      )}

      <RoleForm
        mode="edit"
        role={role}
        groups={context.groups}
        canEdit={canEdit}
      />
    </div>
  )
}
