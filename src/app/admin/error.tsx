"use client"

import { useEffect } from "react"

import { Button } from "@/components/ui"

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[admin]", error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-danger/25 bg-card p-8 text-center shadow-sm">
        <h2 className="text-lg font-bold text-foreground">
          خطا در بارگذاری اطلاعات
        </h2>

        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          ارتباط با پایگاه داده یا پردازش درخواست با خطا مواجه شد. لطفاً دوباره
          تلاش کنید.
        </p>

        <div className="mt-6 flex justify-center">
          <Button onClick={reset}>تلاش دوباره</Button>
        </div>
      </div>
    </div>
  )
}
