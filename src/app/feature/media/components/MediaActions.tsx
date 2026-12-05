"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import {
  cleanupOrphansAction,
  deleteLibraryMediaAction,
} from "../actions/admin"

export function MediaDeleteButton({
  id,
  usageCount,
}: {
  id: number
  usageCount: number
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove() {
    if (usageCount > 0) {
      setError("این فایل در حال استفاده است و قابل حذف نیست.")
      return
    }

    if (!window.confirm("این فایل برای همیشه حذف شود؟")) return

    setError(null)

    startTransition(async () => {
      const result = await deleteLibraryMediaAction(id)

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
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={remove}
        className="text-danger-strong hover:bg-danger-soft"
      >
        حذف
      </Button>

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}

export function CleanupOrphansButton({ orphanCount }: { orphanCount: number }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)

  function cleanup() {
    if (
      !window.confirm(
        `${orphanCount} فایل بدون استفاده پاک شود؟ این عملیات قابل بازگشت نیست.`
      )
    ) {
      return
    }

    setMessage(null)

    startTransition(async () => {
      const result = await cleanupOrphansAction()
      setMessage(result.message)
      router.refresh()
    })
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending || orphanCount === 0}
        onClick={cleanup}
      >
        پاک‌سازی فایل‌های یتیم ({orphanCount.toLocaleString("fa-IR")})
      </Button>

      {message && (
        <p className="text-[10px] text-muted-foreground">{message}</p>
      )}
    </div>
  )
}
