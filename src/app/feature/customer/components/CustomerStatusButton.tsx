"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { setCustomerActiveAction } from "../actions/set-active"

export default function CustomerStatusButton({
  id,
  name,
  isActive,
}: {
  id: number
  name: string
  isActive: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    const next = !isActive

    if (
      !next &&
      !window.confirm(`حساب مشتری «${name}» غیرفعال شود؟`)
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await setCustomerActiveAction(id, next)

      if (!result.success) {
        setError(result.message)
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
        disabled={isPending}
        onClick={toggle}
        className={
          isActive
            ? "text-danger-strong hover:border-danger/30 hover:bg-danger-soft"
            : undefined
        }
      >
        {isPending
          ? "در حال ثبت..."
          : isActive
            ? "غیرفعال‌سازی"
            : "فعال‌سازی"}
      </Button>

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
