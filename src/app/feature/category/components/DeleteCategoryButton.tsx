"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { deleteCategoryAction } from "../actions"

export default function DeleteCategoryButton({
  id,
  name,
  disabled,
}: {
  id: number
  name: string
  disabled?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove() {
    if (
      !window.confirm(
        `دسته‌بندی «${name}» حذف شود؟ محصولات مرتبط از این دسته جدا می‌شوند.`
      )
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await deleteCategoryAction(id)

      if (!result.success) {
        setError(result.message ?? "حذف دسته‌بندی انجام نشد.")
        return
      }

      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled || isPending}
        onClick={remove}
        title={
          disabled
            ? "ابتدا زیردسته‌ها را حذف یا جابه‌جا کنید."
            : undefined
        }
        className="text-danger-strong hover:bg-danger-soft"
      >
        {isPending ? "..." : "حذف"}
      </Button>

      {error && (
        <p className="max-w-40 text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
