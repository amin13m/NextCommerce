"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, FormMessage } from "@/components/ui"

import { assignStaffRolesAction } from "../actions/staff"
import type { RoleUserState } from "../types"

type RoleOption = {
  id: number
  key: string
  name: string
  isSuperAdmin: boolean
}

export default function StaffRolesForm({
  userId,
  roles,
  activeRoleIds,
  canManageSuperAdmin,
  isSelf,
}: {
  userId: number
  roles: RoleOption[]
  activeRoleIds: number[]
  canManageSuperAdmin: boolean
  isSelf: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<RoleUserState | null>(null)

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSelf) return

    const formData = new FormData(event.currentTarget)
    formData.set("userId", String(userId))

    startTransition(async () => {
      const result = await assignStaffRolesAction(
        { success: false },
        formData
      )

      setState(result)

      if (result.success) {
        router.refresh()
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormMessage
        message={state?.message}
        type={state?.success ? "success" : "error"}
      />

      {isSelf && (
        <p className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-xs leading-6 text-warning-strong">
          نقش‌های حساب خودتان قابل تغییر نیست. این محدودیت از قفل‌شدن
          ناخواسته حساب جلوگیری می‌کند.
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {roles.map((role) => {
          const disabled =
            isSelf || (role.isSuperAdmin && !canManageSuperAdmin)

          return (
            <label
              key={role.id}
              className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                disabled
                  ? "cursor-not-allowed border-border bg-muted/40 opacity-70"
                  : "cursor-pointer border-border bg-card hover:border-border-strong"
              }`}
            >
              <input
                type="checkbox"
                name="roleIds"
                value={role.id}
                defaultChecked={activeRoleIds.includes(role.id)}
                disabled={disabled || pending}
                className="mt-0.5 h-5 w-5 rounded border-border accent-primary"
              />

              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground">
                  {role.name}
                </span>
                <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                  {role.key}
                </span>

                {role.isSuperAdmin && (
                  <span className="mt-1 inline-block rounded-md bg-danger-soft px-1.5 py-0.5 text-[9px] font-bold text-danger-strong">
                    حساس — فقط مدیر کل
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>

      <Button
        type="submit"
        loading={pending}
        disabled={pending || isSelf}
      >
        ذخیره نقش‌ها
      </Button>
    </form>
  )
}
