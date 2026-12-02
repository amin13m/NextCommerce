"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Input,
} from "@/components/ui"

import {
  deleteBrandAction,
  renameBrandAction,
} from "../actions"

export default function BrandRowActions({
  name,
  productCount,
}: {
  name: string
  productCount: number
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isEditing, setIsEditing] = useState(false)
  const [nextName, setNextName] = useState(name)
  const [error, setError] = useState<string | null>(null)

  function save() {
    setError(null)

    startTransition(async () => {
      const result = await renameBrandAction(name, nextName)

      if (!result.success) {
        setError(result.message)
        return
      }

      setIsEditing(false)
      router.refresh()
    })
  }

  function remove() {
    if (
      !window.confirm(
        `برند «${name}» از ${productCount} محصول حذف شود؟ محصولات حذف نمی‌شوند، فقط برند آن‌ها خالی می‌شود.`
      )
    ) {
      return
    }

    setError(null)

    startTransition(async () => {
      const result = await deleteBrandAction(name)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  if (isEditing) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Input
          value={nextName}
          onChange={(event) => setNextName(event.target.value)}
          aria-label="نام جدید برند"
          className="h-9 w-40 text-xs"
        />

        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={save}
        >
          {isPending ? "..." : "ذخیره"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() => {
            setIsEditing(false)
            setNextName(name)
            setError(null)
          }}
        >
          انصراف
        </Button>

        {error && (
          <p className="w-full text-[10px] font-semibold text-danger-strong">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={isPending}
        onClick={() => setIsEditing(true)}
      >
        تغییر نام
      </Button>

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
        <p className="w-full text-[10px] font-semibold text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
