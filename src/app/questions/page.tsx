import Link from "next/link"

import { MessageCircleQuestion } from "lucide-react"

import { requireUser } from "@/app/feature/auth/auth"
import {
  getCustomerQuestions,
} from "@/app/feature/question/service"
import type { QuestionStatus } from "@/app/feature/question/types"
import Container from "@/components/layouts/Container"
import { Card, CardContent } from "@/components/ui"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

const statusMeta: Record<
  QuestionStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "در انتظار پاسخ",
    className: "bg-warning-soft text-warning-strong",
  },
  answered: {
    label: "پاسخ داده شده",
    className: "bg-success-soft text-success-strong",
  },
  closed: {
    label: "بسته شده",
    className: "bg-muted text-muted-foreground",
  },
}

export default async function CustomerQuestionsPage() {
  const user = await requireUser("/questions")
  const questions = await getCustomerQuestions(user.id)

  const answered = questions.filter((item) => item.status === "answered").length
  const pending = questions.filter((item) => item.status === "pending").length

  return (
    <main className="py-6 sm:py-8 lg:py-10">
      <Container className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">پرسش‌های من</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatNumber(questions.length)} پرسش ·{" "}
              {formatNumber(answered)} پاسخ داده شده ·{" "}
              {formatNumber(pending)} در انتظار
            </p>
          </div>

          <Link
            href="/products"
            className="rounded-xl bg-primary-soft px-3 py-2 text-xs font-semibold text-primary"
          >
            مشاهده محصولات
          </Link>
        </div>

        {questions.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center text-sm text-muted-foreground">
              <MessageCircleQuestion className="mx-auto mb-3 h-7 w-7" />
              هنوز پرسشی ثبت نکرده‌اید. در صفحه هر محصول می‌توانید پرسش خود را
              ثبت کنید.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {questions.map((item) => {
              const meta = statusMeta[item.status]

              return (
                <article
                  key={item.id}
                  id={`question-${item.id}`}
                  className="scroll-mt-28 rounded-2xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-foreground">
                        {item.question}
                      </p>
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="font-semibold text-primary hover:text-primary-hover"
                        >
                          {item.productName}
                        </Link>
                        <span className="h-1 w-1 rounded-full bg-border" />
                        <span>{formatJalaliDateTime(item.createdAt)}</span>
                      </p>
                    </div>

                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  {item.answer ? (
                    <p className="mt-3 rounded-xl bg-muted/40 p-3 text-sm leading-7 text-foreground">
                      <span className="font-semibold">پاسخ کارشناس: </span>
                      {item.answer}
                      {item.answeredAt && (
                        <span className="mt-1 block text-[10px] text-muted-foreground">
                          {formatJalaliDateTime(item.answeredAt)}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      پرسش شما در صف بررسی کارشناسان است.
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </Container>
    </main>
  )
}
