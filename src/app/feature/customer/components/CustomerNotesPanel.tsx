"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Input } from "@/components/ui"
import { formatJalaliDateTime } from "@/lib/format"

import {
  createCustomerNoteAction,
  deleteCustomerNoteAction,
} from "../actions/admin"

export default function CustomerNotesPanel({
  userId,
  notes,
}: {
  userId: number
  notes: Array<{
    id: number
    note: string
    createdAt: Date | null
    authorName: string | null
  }>
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)

  function add() {
    const note = text.trim()

    if (!note) {
      setError("متن یادداشت را وارد کنید.")
      return
    }

    setError(null)
    startTransition(async () => {
      const result = await createCustomerNoteAction(userId, note)

      if (!result.success) {
        setError(result.message)
        return
      }

      setText("")
      router.refresh()
    })
  }

  function remove(noteId: number) {
    if (!window.confirm("این یادداشت حذف شود؟")) return

    setError(null)
    startTransition(async () => {
      const result = await deleteCustomerNoteAction(userId, noteId)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="یادداشت داخلی (فقط برای کارکنان)"
          maxLength={2000}
          className="h-9 text-xs"
          aria-label="یادداشت داخلی"
        />
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={add}
        >
          افزودن
        </Button>
      </div>

      {error && (
        <p className="text-[11px] font-semibold text-danger-strong">{error}</p>
      )}

      {notes.length === 0 ? (
        <p className="text-xs text-muted-foreground">یادداشتی ثبت نشده است.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="rounded-xl border border-border bg-muted/40 p-3"
            >
              <p className="text-xs leading-6 text-foreground">{note.note}</p>
              <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                <span>
                  {note.authorName ?? "سیستم"} — {formatJalaliDateTime(note.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={() => remove(note.id)}
                  disabled={isPending}
                  className="font-bold text-danger-strong hover:underline"
                >
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
