"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import {
  deleteBannerAction,
  setBannerActiveAction,
} from "../actions"

export default function BannerRowActions({
  id,
  title,
  isActive,
}: {
  id: number
  title: string
  isActive: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    setError(null)
    startTransition(async () => {
      const result = await setBannerActiveAction(id, !isActive)
      if (!result.success) {
        setError(result.message)
        return
      }
      router.refresh()
    })
  }

  function remove() {
    if (!window.confirm(`بنر «${title}» حذف شود؟`)) return
    setError(null)
    startTransition(async () => {
      const result = await deleteBannerAction(id)
      if (!result.success) {
        setError(result.message)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={toggle}
        >
          {isActive ? "غیرفعال" : "فعال"}
        </Button>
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
      </div>
      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}
