"use client"

import { useState, useTransition } from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { LogIn, Send, Star } from "lucide-react"

import { Button } from "@/components/ui"

import { submitProductReviewAction } from "../customer-actions"
import type { ProductReviewContext } from "../types"

const STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار بازبینی",
  approved: "تأییدشده",
  rejected: "ردشده",
}

export default function ProductReviewForm({
  productId,
  context,
  isAuthenticated,
}: {
  productId: number
  context: ProductReviewContext
  isAuthenticated: boolean
}) {
  const router = useRouter()
  const [rating, setRating] = useState(context.review?.rating ?? 0)
  const [comment, setComment] = useState(context.review?.comment ?? "")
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
          برای ثبت نظر و امتیاز ابتدا وارد حساب کاربری خود شوید.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href="/login">ورود به حساب</Link>
        </Button>
      </div>
    )
  }

  if (!context.eligibility.eligible) {
    return (
      <div className="rounded-xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
        {context.eligibility.reason === "not_delivered"
          ? "این محصول را خریداری کرده‌اید، اما سفارش آن هنوز تحویل نشده است. پس از تحویل می‌توانید نظر ثبت کنید."
          : "فقط مشتریانی که این محصول را خریداری و دریافت کرده‌اند می‌توانند نظر و امتیاز ثبت کنند."}
      </div>
    )
  }

  function submit() {
    setMessage(null)

    if (rating < 1) {
      setMessage({ success: false, text: "لطفاً امتیاز خود را انتخاب کنید." })
      return
    }

    startTransition(async () => {
      const result = await submitProductReviewAction({
        productId,
        rating,
        comment,
      })

      if (!result.success) {
        setMessage({ success: false, text: result.message })
        return
      }

      setMessage({ success: true, text: result.message })
      router.refresh()
    })
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">
          {context.review ? "ویرایش نظر شما" : "ثبت نظر و امتیاز"}
        </p>

        {context.review && (
          <span className="rounded-lg bg-warning-soft px-2 py-1 text-[10px] font-bold text-warning-strong">
            وضعیت فعلی: {STATUS_LABEL[context.review.status] ?? context.review.status}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }, (_, index) => {
          const value = index + 1

          return (
            <button
              key={value}
              type="button"
              aria-label={`${value} ستاره`}
              onClick={() => setRating(value)}
              className="p-0.5 transition hover:scale-110"
            >
              <Star
                size={26}
                className={
                  value <= rating
                    ? "fill-warning text-warning"
                    : "text-border"
                }
              />
            </button>
          )
        })}

        <span className="mr-2 text-xs font-semibold text-muted-foreground">
          {rating > 0 ? `${rating} از ۵` : "بدون امتیاز"}
        </span>
      </div>

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={4}
        maxLength={1500}
        placeholder="تجربه خود از این محصول را بنویسید (اختیاری)."
        className="w-full rounded-xl border border-border bg-background p-3 text-sm leading-7 outline-none transition focus:border-primary"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {comment.trim().length.toLocaleString("fa-IR")} از ۱۵۰۰ کاراکتر
        </span>

        <Button
          type="button"
          size="sm"
          loading={pending}
          disabled={pending}
          onClick={submit}
        >
          <Send size={14} />
          {context.review ? "ذخیره ویرایش" : "ثبت نظر"}
        </Button>
      </div>

      <p className="text-[10px] text-muted-foreground">
        نظرها پس از بازبینی کارشناسان در صفحه محصول نمایش داده می‌شوند.
      </p>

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
