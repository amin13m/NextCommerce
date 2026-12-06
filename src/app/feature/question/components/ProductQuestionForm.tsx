"use client"

import { useState, useTransition } from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { LogIn, MessageCircleQuestion, Send } from "lucide-react"

import { Button } from "@/components/ui"

import { submitProductQuestionAction } from "../customer-actions"

export default function ProductQuestionForm({
  productId,
  isAuthenticated,
}: {
  productId: number
  isAuthenticated: boolean
}) {
  const router = useRouter()
  const [question, setQuestion] = useState("")
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{
    success: boolean
    text: string
  } | null>(null)

  if (!isAuthenticated) {
    return (
      <div className="rounded-xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2">
          <LogIn size={16} />
          برای ثبت پرسش ابتدا وارد حساب کاربری خود شوید.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href="/login">ورود به حساب</Link>
        </Button>
      </div>
    )
  }

  function submit() {
    setMessage(null)

    startTransition(async () => {
      const result = await submitProductQuestionAction({
        productId,
        question,
      })

      if (!result.success) {
        setMessage({ success: false, text: result.message })
        return
      }

      setMessage({ success: true, text: result.message })
      setQuestion("")
      router.refresh()
    })
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <MessageCircleQuestion size={16} />
        پرسش خود را درباره این محصول بپرسید
      </p>

      <textarea
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="پرسش شما پس از پاسخ کارشناسان در همین صفحه نمایش داده می‌شود."
        className="w-full rounded-xl border border-border bg-background p-3 text-sm leading-7 outline-none transition focus:border-primary"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {question.trim().length.toLocaleString("fa-IR")} از ۱۰۰۰ کاراکتر
        </span>

        <Button
          type="button"
          size="sm"
          loading={pending}
          disabled={pending || question.trim().length < 5}
          onClick={submit}
        >
          <Send size={14} />
          ثبت پرسش
        </Button>
      </div>

      {message && (
        <p
          className={
            message.success
              ? "text-xs text-success-strong"
              : "text-xs text-danger-strong"
          }
        >
          {message.text}
        </p>
      )}
    </div>
  )
}
