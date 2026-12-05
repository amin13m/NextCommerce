"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui"

import { setModuleEnabledAction } from "../actions"
import type { ModuleState } from "../types"

export default function ModuleToggle({ module }: { module: ModuleState }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const blockedReason = module.enabled
    ? module.enabledDependents.length > 0
      ? "ابتدا ماژول‌های وابسته را غیرفعال کنید."
      : null
    : module.dependencies.length > 0
      ? "فعال‌سازی نیازمند فعال بودن ماژول‌های پیش‌نیاز است."
      : null

  function toggle() {
    setError(null)
    startTransition(async () => {
      const result = await setModuleEnabledAction(module.id, !module.enabled)
      if (!result.success) {
        setError(result.message)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        size="sm"
        variant={module.enabled ? "outline" : "primary"}
        loading={isPending}
        onClick={toggle}
        title={blockedReason ?? undefined}
      >
        {module.enabled ? "غیرفعال کردن" : "فعال کردن"}
      </Button>

      {blockedReason && (
        <p className="text-[10px] text-muted-foreground">{blockedReason}</p>
      )}

      {error && (
        <p className="text-[10px] font-semibold text-danger-strong">{error}</p>
      )}
    </div>
  )
}
