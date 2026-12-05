"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Input, Select } from "@/components/ui"

import {
  deleteTagAction,
  mergeTagsAction,
  renameTagAction,
} from "../actions/admin"

export default function TagRowActions({
  id,
  name,
  usageCount,
  others,
}: {
  id: number
  name: string
  usageCount: number
  others: Array<{ id: number; name: string }>
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [mode, setMode] = useState<"idle" | "rename" | "merge">("idle")
  const [nextName, setNextName] = useState(name)
  const [targetId, setTargetId] = useState<number | "">("")
  const [error, setError] = useState<string | null>(null)

  function run(task: () => Promise<{ success: boolean; message: string }>) {
    setError(null)

    startTransition(async () => {
      const result = await task()

      if (!result.success) {
        setError(result.message)
        return
      }

      setMode("idle")
      router.refresh()
    })
  }

  function remove() {
    if (
      !window.confirm(
        `برچسب «${name}» که در ${usageCount} محصول استفاده شده حذف شود؟ اتصال محصولات حذف می‌شود اما محصولات باقی می‌مانند.`
      )
    ) {
      return
    }

    run(() => deleteTagAction(id))
  }

  if (mode === "rename") {
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            value={nextName}
            onChange={(event) => setNextName(event.target.value)}
            aria-label="نام جدید برچسب"
            className="h-9 w-40 text-xs"
          />
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={() => run(() => renameTagAction(id, nextName))}
          >
            ذخیره
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setMode("idle")
              setNextName(name)
              setError(null)
            }}
          >
            انصراف
          </Button>
        </div>
        {error && (
          <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
        )}
      </div>
    )
  }

  if (mode === "merge") {
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Select
            value={targetId}
            onChange={(event) =>
              setTargetId(
                event.target.value ? Number(event.target.value) : ""
              )
            }
            className="h-9 w-48 text-xs"
            aria-label="برچسب مقصد"
          >
            <option value="">انتخاب برچسب مقصد</option>
            {others.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            size="sm"
            disabled={isPending || targetId === ""}
            onClick={() => {
              if (targetId === "") return
              run(() => mergeTagsAction(id, Number(targetId)))
            }}
          >
            ادغام
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setMode("idle")
              setError(null)
            }}
          >
            انصراف
          </Button>
        </div>
        {error && (
          <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setMode("rename")}
        >
          تغییر نام
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={others.length === 0}
          onClick={() => setMode("merge")}
        >
          ادغام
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
      </div>
      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}
