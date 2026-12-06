"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { deleteProductAction } from "../actions/delete-product"
import { updateProductStatusAction } from "../actions/update-status"
import type { AdminProductStatus } from "../types"

/**
 * Row actions are gated per permission: `products.update` for status changes,
 * `products.delete` for removal. Callers pass the server-resolved matrix flags;
 * the server action still re-checks them.
 */
export default function ProductRowActions({
  id,
  name,
  status,
  canUpdate,
  canDelete,
}: {
  id: number
  name: string
  status: AdminProductStatus
  canUpdate: boolean
  canDelete: boolean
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

  if (!canUpdate && !canDelete) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {canUpdate && status !== "active" && (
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

      {canUpdate && status === "active" && (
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

      {canDelete && (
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
      )}

      {error && (
        <span className="w-full text-[10px] font-semibold text-danger-strong">
          {error}
        </span>
      )}
    </div>
  )
}
