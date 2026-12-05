"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Checkbox,
  FormField,
  FormMessage,
  Input,
  Textarea,
} from "@/components/ui"

import {
  createRoleAction,
  updateRoleAction,
} from "../actions/roles"
import type {
  PermissionItem,
  RoleDetail,
} from "../types"

type PermissionGroup = {
  module: string
  label: string
  permissions: PermissionItem[]
}

export default function RoleForm({
  mode,
  role,
  groups,
  canEdit,
}: {
  mode: "create" | "edit"
  role?: RoleDetail
  groups: PermissionGroup[]
  canEdit: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<{
    success: boolean
    message?: string
  } | null>(null)

  const allPermissionIds = groups.flatMap((group) =>
    group.permissions.map((permission) => permission.id)
  )

  const selectedIds = new Set(
    role?.isSuperAdmin
      ? allPermissionIds
      : role?.permissionIds ?? []
  )

  const locked = !canEdit || Boolean(role?.isSuperAdmin)

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formData = new FormData(event.currentTarget)

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createRoleAction({ success: false }, formData)
          : await updateRoleAction({ success: false }, formData)

      setState(result)

      if (!result.success) return

      if (mode === "create" && result.roleId) {
        router.push(`/admin/settings/roles/${result.roleId}`)
        router.refresh()
        return
      }

      router.refresh()
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {mode === "edit" && role && (
        <input type="hidden" name="id" value={role.id} />
      )}

      <FormMessage
        message={state?.message}
        type={state?.success ? "success" : "error"}
      />

      {role?.isSystem && (
        <input type="hidden" name="key" value={role.key} />
      )}

      {role?.isSuperAdmin && (
        <div className="rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-xs leading-6 text-danger-strong">
          نقش مدیر کل به‌صورت سیستمی مالک تمام دسترسی‌هاست و قابل ویرایش
          نیست.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="نام نقش"
          htmlFor="role-name"
          required
        >
          <Input
            id="role-name"
            name="name"
            defaultValue={role?.name}
            disabled={locked}
            required
          />
        </FormField>

        <FormField
          label="کلید نقش"
          htmlFor="role-key"
          required
          description="حروف کوچک انگلیسی، عدد و زیرخط. پس از ایجاد قابل تغییر نیست برای نقش‌های سیستمی."
        >
          <Input
            id="role-key"
            name="key"
            dir="ltr"
            defaultValue={role?.key}
            disabled={locked || Boolean(role?.isSystem)}
            required
          />
        </FormField>
      </div>

      <FormField label="توضیحات" htmlFor="role-description">
        <Textarea
          id="role-description"
          name="description"
          rows={2}
          defaultValue={role?.description ?? ""}
          disabled={locked}
          maxLength={500}
        />
      </FormField>

      <div className="space-y-4">
        <div>
          <h2 className="font-bold text-foreground">
            ماتریس دسترسی‌ها
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            دسترسی‌ها بر اساس ماژول و عملیات گروه‌بندی شده‌اند. هر تغییر
            پس از ذخیره، نشست کاربران این نقش را می‌بندد.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {groups.map((group) => (
            <section
              key={group.module}
              className="rounded-2xl border border-border bg-card p-4 shadow-sm"
            >
              <h3 className="border-b border-border pb-3 text-sm font-bold text-foreground">
                {group.label}
              </h3>

              <div className="mt-3 space-y-2.5">
                {group.permissions.map((permission) => (
                  <div
                    key={permission.id}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">
                        {permission.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        {permission.key}
                      </p>
                    </div>

                    <Checkbox
                      name="permissionIds"
                      value={permission.id}
                      defaultChecked={selectedIds.has(permission.id)}
                      disabled={locked}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {canEdit && !role?.isSuperAdmin && (
        <Button type="submit" loading={pending} disabled={pending}>
          {mode === "create" ? "ایجاد نقش" : "ذخیره تغییرات"}
        </Button>
      )}
    </form>
  )
}
