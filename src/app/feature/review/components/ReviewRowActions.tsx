"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Input } from "@/components/ui"

import { deleteReviewAction, moderateReviewAction } from "../actions"

/**
 * Moderation controls require `reviews.update`; permanent deletion requires
 * `reviews.delete`. Flags come from the server-resolved permission matrix; the
 * server actions re-check them.
 */
export default function ReviewRowActions({
  id,
  status,
  canModerate,
  canDelete,
}: {
  id: number
  status: "pending" | "approved" | "rejected"
  canModerate: boolean
  canDelete: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [showNote, setShowNote] = useState(false)

  function moderate(nextStatus: "pending" | "approved" | "rejected") {
    setError(null)

    startTransition(async () => {
      const result = await moderateReviewAction(id, nextStatus, note || null)

      if (!result.success) {
        setError(result.message)
        return
      }

      setShowNote(false)
      router.refresh()
    })
  }

  function remove() {
    if (!window.confirm("این نظر برای همیشه حذف شود؟")) return

    setError(null)

    startTransition(async () => {
      const result = await deleteReviewAction(id)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  if (!canModerate && !canDelete) return null

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {canModerate && (
          <>
            {status !== "approved" && (
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() => moderate("approved")}
                className="bg-success-soft text-success-strong hover:bg-success-soft/80"
              >
                تأیید
              </Button>
            )}

            {status !== "rejected" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => moderate("rejected")}
              >
                رد
              </Button>
            )}

            {status !== "pending" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={() => moderate("pending")}
              >
                در انتظار
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => setShowNote((value) => !value)}
            >
              یادداشت
            </Button>
          </>
        )}

        {canDelete && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={remove}
            className="text-danger-strong hover:bg-danger-soft"
          >
            حذف
          </Button>
        )}
      </div>

      {showNote && canModerate && (
        <div className="space-y-1.5">
          <Input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="یادداشت بازبینی (اختیاری)"
            className="h-9 text-xs"
            maxLength={500}
          />
          <p className="text-[10px] text-muted-foreground">
            یادداشت همراه با اقدام بعدی ذخیره می‌شود.
          </p>
        </div>
      )}

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}
