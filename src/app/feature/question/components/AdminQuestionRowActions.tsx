"use client"

import { useState, useTransition } from "react"

import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import {
  answerQuestionAction,
  updateQuestionStatusAction,
} from "../admin-actions"
import type {
  QuestionAnswerHistoryItem,
  QuestionStatus,
} from "../types"

export default function AdminQuestionRowActions({
  id,
  status,
  answer,
  history,
}: {
  id: number
  status: QuestionStatus
  answer: string | null
  history: QuestionAnswerHistoryItem[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [draft, setDraft] = useState(answer ?? "")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function run(action: () => Promise<{ success: boolean; message: string }>) {
    setError(null)
    setSuccess(null)

    startTransition(async () => {
      const result = await action()

      if (!result.success) {
        setError(result.message)
        return
      }

      setSuccess(result.message)
      router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <label htmlFor={`answer-${id}`} className="text-xs font-semibold">
          {answer ? "ویرایش پاسخ" : "پاسخ به پرسش"}
        </label>
        <textarea
          id={`answer-${id}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="پاسخ کارشناس را وارد کنید."
          className="w-full rounded-xl border border-border bg-background p-3 text-sm leading-7 outline-none transition focus:border-primary"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            disabled={isPending || draft.trim().length < 2}
            onClick={() =>
              run(() =>
                answerQuestionAction({
                  questionId: id,
                  answer: draft,
                })
              )
            }
          >
            {answer ? "ذخیره ویرایش پاسخ" : "ثبت پاسخ"}
          </Button>

          {status !== "pending" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() =>
                run(() => updateQuestionStatusAction(id, "pending"))
              }
            >
              بازگشت به در انتظار
            </Button>
          )}

          {status !== "closed" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() =>
                run(() => updateQuestionStatusAction(id, "closed"))
              }
            >
              بستن پرسش
            </Button>
          )}

          {status !== "answered" && answer && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() =>
                run(() => updateQuestionStatusAction(id, "answered"))
              }
            >
              علامت‌گذاری به‌عنوان پاسخ‌داده‌شده
            </Button>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <details className="rounded-xl border border-border bg-muted/30 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-foreground">
            تاریخچه پاسخ‌ها ({history.length.toLocaleString("fa-IR")})
          </summary>

          <div className="mt-2 space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-background/70 p-2.5 text-xs leading-6 text-muted-foreground"
              >
                <p className="text-foreground">{item.answer}</p>
                <p className="mt-1 text-[10px]">
                  {item.answeredByName ?? "کارشناس"} ·{" "}
                  {item.createdAt
                    ? new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
                        dateStyle: "short",
                        timeStyle: "short",
                      }).format(new Date(item.createdAt))
                    : "-"}
                </p>
              </div>
            ))}
          </div>
        </details>
      )}

      {error && (
        <p className="text-[11px] font-semibold text-danger-strong">{error}</p>
      )}
      {success && (
        <p className="text-[11px] font-semibold text-success-strong">{success}</p>
      )}
    </div>
  )
}
