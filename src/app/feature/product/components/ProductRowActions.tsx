"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { deleteProductAction } from "../actions/delete-product"
import { updateProductStatusAction } from "../actions/update-status"
import type { AdminProductStatus } from "../types"

export default function ProductRowActions({
  id,
  name,
  status,
}: {
  id: number
  name: string
  status: AdminProductStatus
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function changeStatus(next: AdminProductStatus) {
    setError(null)

    startTransition(async () => {
      const result = await updateProductStatusAction(id, next)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  function remove() {
    if (
      !window.confirm(
        `محصول «${name}» حذف شود؟ این عملیات محصول را از فهرست خارج می‌کند.`
      )
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await deleteProductAction(id)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status !== "active" && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() => changeStatus("active")}
        >
          فعال‌سازی
        </Button>
      )}

      {status === "active" && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() => changeStatus("draft")}
        >
          غیرفعال‌سازی
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={remove}
        className="text-danger-strong hover:bg-danger-soft"
      >
        حذف
      </Button>

      {error && (
        <span className="w-full text-[10px] font-semibold text-danger-strong">
          {error}
        </span>
      )}
    </div>
  )
}
