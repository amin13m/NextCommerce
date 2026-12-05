"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { setStaffActiveAction } from "../actions/staff"

export default function StaffStatusButton({
  userId,
  name,
  isActive,
  disabled,
}: {
  userId: number
  name: string
  isActive: boolean
  disabled?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    const next = !isActive

    if (
      !next &&
      !window.confirm(
        `دسترسی کارمند «${name}» غیرفعال شود؟ نشست‌های فعلی او بسته می‌شود.`
      )
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await setStaffActiveAction(userId, next)

      if (!result.success) {
        setError(result.message ?? "تغییر وضعیت انجام نشد.")
        return
      }

      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={isActive ? "outline" : "primary"}
        size="sm"
        disabled={pending || disabled}
        onClick={toggle}
        className={
          isActive
            ? "text-danger-strong hover:border-danger/30 hover:bg-danger-soft"
            : undefined
        }
      >
        {pending
          ? "در حال ثبت..."
          : isActive
            ? "غیرفعال‌سازی دسترسی"
            : "فعال‌سازی دسترسی"}
      </Button>

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
