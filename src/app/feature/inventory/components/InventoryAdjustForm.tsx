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
  warehouses,
  variants,
}: {
  productId: number
  currentStock: number
  warehouses?: Array<{ id: number; name: string; isDefault: boolean }>
  variants?: Array<{
    id: number
    label: string
    stock: number
  }>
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
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-end"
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
          className="h-11 w-full text-xs sm:h-9 sm:w-32"
        >
          <option value="increment">افزایش</option>
          <option value="decrement">کاهش</option>
          <option value="set">تنظیم مقدار</option>
        </Select>

        {warehouses && warehouses.length > 0 && (
          <Select
            name="warehouseId"
            defaultValue={
              warehouses.find((warehouse) => warehouse.isDefault)?.id ?? ""
            }
            aria-label="انبار"
            className="h-11 w-full text-xs sm:h-9 sm:w-36"
          >
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </Select>
        )}

        {variants && variants.length > 0 && (
          <Select
            name="variantId"
            defaultValue=""
            aria-label="تنوع"
            className="h-11 w-full text-xs sm:h-9 sm:w-36"
          >
            <option value="">محصول پایه</option>
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variant.label} ({variant.stock})
              </option>
            ))}
          </Select>
        )}

        <Input
          name="quantity"
          type="number"
          min={0}
          defaultValue={1}
          aria-label="مقدار"
          className="h-11 w-full text-xs sm:h-9 sm:w-20"
        />

        <Input
          name="reason"
          placeholder="دلیل (اختیاری)"
          aria-label="دلیل تغییر"
          className="h-11 w-full text-xs sm:h-9 sm:w-32"
        />

        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="col-span-2 h-11 w-full sm:col-span-1 sm:h-9 sm:w-auto"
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
