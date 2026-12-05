"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Textarea } from "@/components/ui"

import { replyToMessageAction } from "../actions/admin"

export default function MessageReplyForm({ id }: { id: number }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [body, setBody] = useState("")
  const [error, setError] = useState<string | null>(null)

  function submit() {
    const text = body.trim()

    if (!text) {
      setError("متن پاسخ را وارد کنید.")
      return
    }

    setError(null)
    startTransition(async () => {
      const result = await replyToMessageAction(id, text)

      if (!result.success) {
        setError(result.message)
        return
      }

      setBody("")
      router.refresh()
    })
  }

  return (
    <div className="space-y-2">
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={4}
        maxLength={4000}
        placeholder="پاسخ خود را بنویسید…"
        aria-label="متن پاسخ"
      />

      <Button type="button" size="sm" disabled={isPending} onClick={submit}>
        ثبت پاسخ
      </Button>

      {error && (
        <p className="text-[11px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}
