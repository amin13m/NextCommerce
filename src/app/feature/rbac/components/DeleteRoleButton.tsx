"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { deleteRoleAction } from "../actions/roles"

export default function DeleteRoleButton({
  roleId,
  roleName,
}: {
  roleId: number
  roleName: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove() {
    if (
      !window.confirm(
        `نقش «${roleName}» حذف شود؟ تاریخچه تخصیص‌ها حفظ می‌شود.`
      )
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await deleteRoleAction(roleId)

      if (!result.success) {
        setError(result.message ?? "حذف نقش انجام نشد.")
        return
      }

      router.push("/admin/settings/roles")
      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={pending}
        disabled={pending}
        onClick={remove}
        className="text-danger-strong hover:border-danger/30 hover:bg-danger-soft"
      >
        حذف نقش
      </Button>

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
