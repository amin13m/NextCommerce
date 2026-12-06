"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import {
  deleteBrandAdminAction,
  setBrandActiveAdminAction,
} from "../actions/admin"

export default function BrandAdminRowActions({
  id,
  name,
  isActive,
  productCount,
  canUpdate,
  canDelete,
}: {
  id: number
  name: string
  isActive: boolean
  productCount: number
  canUpdate: boolean
  canDelete: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    setError(null)
    startTransition(async () => {
      const result = await setBrandActiveAdminAction(id, !isActive)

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
        `برند «${name}» حذف شود؟${
          productCount > 0
            ? " ابتدا محصولات متصل را منتقل کنید."
            : ""
        }`
      )
    ) {
      return
    }

    setError(null)
    startTransition(async () => {
      const result = await deleteBrandAdminAction(id)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  if (!canUpdate && !canDelete) return null

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1">
        {canUpdate && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={toggle}
          >
            {isActive ? "غیرفعال" : "فعال"}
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
      </div>

      {error && (
        <p className="max-w-[240px] text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
