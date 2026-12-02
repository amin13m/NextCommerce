"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"

import { adjustStockAction } from "../actions/adjust-stock"
import type { InventoryMutationResult } from "../types"

const initialState: InventoryMutationResult = {
  success: false,
  message: "",
}

export default function InventoryAdjustForm({
  productId,
  currentStock,
}: {
  productId: number
  currentStock: number
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    adjustStockAction,
    initialState
  )

  useEffect(() => {
    if (state.success) {
      router.refresh()
    }
  }, [state, router])

  return (
    <div className="space-y-2">
      <form
        action={formAction}
        className="flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="productId" value={productId} />
        <input
          type="hidden"
          name="currentStock"
          value={currentStock}
        />

        <Select
          name="mode"
          defaultValue="increment"
          aria-label="نوع تغییر موجودی"
          className="h-9 w-32 text-xs"
        >
          <option value="increment">افزایش</option>
          <option value="decrement">کاهش</option>
          <option value="set">تنظیم مقدار</option>
        </Select>

        <Input
          name="quantity"
          type="number"
          min={0}
          defaultValue={1}
          aria-label="مقدار"
          className="h-9 w-20 text-xs"
        />

        <Input
          name="reason"
          placeholder="دلیل (اختیاری)"
          aria-label="دلیل تغییر"
          className="h-9 w-32 text-xs"
        />

        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="h-9"
        >
          {isPending ? "..." : "ثبت"}
        </Button>
      </form>

      {state.message && (
        <p
          role="status"
          className={`text-[10px] font-semibold ${
            state.success
              ? "text-success-strong"
              : "text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}
    </div>
  )
}
