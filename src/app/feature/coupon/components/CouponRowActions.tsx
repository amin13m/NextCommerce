"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { setCouponActiveAction } from "../actions"

export default function CouponRowActions({
  id,
  isActive,
}: {
  id: number
  isActive: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function toggle() {
    startTransition(async () => {
      await setCouponActiveAction(id, !isActive)
      router.refresh()
    })
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      loading={isPending}
      onClick={toggle}
      className={
        isActive
          ? "text-danger-strong hover:bg-danger-soft"
          : "text-success-strong hover:bg-success-soft"
      }
    >
      {isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
    </Button>
  )
}
