"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Checkbox,
  FormField,
  Input,
  Select,
} from "@/components/ui"

import {
  confirmCountAction,
  createCountAction,
} from "../actions/count-stock"
import { adjustStockAction } from "../actions/adjust-stock"
import { StockOptionsSelect } from "./ReceiptForm"
import type {
  InventoryOperationResult,
  StockOption,
} from "../operations-types"
import type { InventoryMutationResult } from "../types"

const initial: InventoryOperationResult = { success: false, message: "" }
const adjustInitial: InventoryMutationResult = {
  success: false,
  message: "",
}

interface CountRow {
  key: string
  counted: string
  reason: string
}

const emptyRow: CountRow = { key: "", counted: "0", reason: "" }

export function CountForm({
  warehouses,
  options,
}: {
  warehouses: Array<{ id: number; name: string; isDefault: boolean }>
  options: StockOption[]
}) {
  const router = useRouter()
  const [rows, setRows] = useState<CountRow[]>([{ ...emptyRow }])
  const [state, formAction, isPending] = useActionState(
    createCountAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  function updateRow(index: number, patch: Partial<CountRow>) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row
      )
    )
  }

  const selectedKeys = rows.map((row) => row.key).filter(Boolean)
  const hasDuplicate =
    new Set(selectedKeys).size !== selectedKeys.length

  return (
    <form action={formAction} className="space-y-4">
      {state.message && (
        <p
          role="status"
          className={`rounded-xl border p-3 text-xs leading-6 ${
            state.success
              ? "border-success/25 bg-success-soft text-success-strong"
              : "border-danger/25 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="انبار" htmlFor="count-warehouse" required>
          <Select id="count-warehouse" name="warehouseId" required>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
                {warehouse.isDefault ? " (پیش‌فرض)" : ""}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="یادداشت شمارش" htmlFor="count-note">
          <Input id="count-note" name="note" placeholder="اختیاری" />
        </FormField>
      </div>

      <div className="space-y-3">
        {rows.map((row, index) => {
          const [productId, variantId] = row.key.split(":")

          return (
            <div
              key={index}
              className="space-y-3 rounded-xl border border-border bg-muted/30 p-3"
            >
              {row.key && (
                <>
                  <input type="hidden" name="productId" value={productId} />
                  <input
                    type="hidden"
                    name="variantId"
                    value={variantId || ""}
                  />
                </>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px_1fr_auto]">
                <Select
                  aria-label="محصول / تنوع"
                  value={row.key}
                  onChange={(event) =>
                    updateRow(index, { key: event.target.value })
                  }
                  required
                >
                  <option value="" disabled>
                    انتخاب محصول / تنوع
                  </option>
                  {options.map((option) => (
                    <option
                      key={`${option.productId}:${option.variantId ?? "base"}`}
                      value={`${option.productId}:${option.variantId ?? ""}`}
                    >
                      {option.productName}
                      {option.variantLabel
                        ? ` — ${option.variantLabel}`
                        : ""}{" "}
                      (موجودی: {option.stock})
                    </option>
                  ))}
                </Select>

                <Input
                  aria-label="موجودی شمارش‌شده"
                  name="countedStock"
                  type="number"
                  min={0}
                  value={row.counted}
                  onChange={(event) =>
                    updateRow(index, { counted: event.target.value })
                  }
                  required
                />

                <Input
                  aria-label="دلیل مغایرت"
                  name="discrepancyReason"
                  value={row.reason}
                  onChange={(event) =>
                    updateRow(index, { reason: event.target.value })
                  }
                  placeholder="دلیل مغایرت (در صورت وجود)"
                />

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setRows((current) =>
                      current.length === 1
                        ? current
                        : current.filter((_, rowIndex) => rowIndex !== index)
                    )
                  }
                >
                  حذف
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setRows((current) => [...current, { ...emptyRow }])}
        >
          افزودن ردیف
        </Button>

        <Checkbox name="confirm" value="true" label="ثبت و تأیید فوری شمارش" defaultChecked />
      </div>

      {hasDuplicate && (
        <p className="text-xs font-semibold text-danger-strong">
          یک محصول/تنوع بیش از یک بار انتخاب شده است.
        </p>
      )}

      <Button
        type="submit"
        disabled={isPending || hasDuplicate}
        loading={isPending}
      >
        ثبت شمارش
      </Button>
    </form>
  )
}

export function ConfirmCountButton({ countId }: { countId: number }) {  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    confirmCountAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm("تأیید شمارش موجودی را با مقادیر شمارش‌شده هم‌تراز می‌کند. ادامه می‌دهید؟")) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="countId" value={countId} />

      <Button type="submit" size="sm" disabled={isPending} loading={isPending}>
        تأیید و اصلاح موجودی
      </Button>

      {state.message && !state.success && (
        <span className="mt-1 block text-[10px] text-danger-strong">
          {state.message}
        </span>
      )}
    </form>
  )
}

export function WarehouseAdjustForm({
  warehouseId,
  options,
}: {
  warehouseId: number
  options: StockOption[]
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    adjustStockAction,
    adjustInitial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="warehouseId" value={warehouseId} />

      {state.message && (
        <p
          role="status"
          className={`rounded-xl border p-3 text-xs leading-6 ${
            state.success
              ? "border-success/25 bg-success-soft text-success-strong"
              : "border-danger/25 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="محصول / تنوع" htmlFor="adjust-stock-key" required>
          <StockOptionsSelect options={options} id="adjust-stock-key" />
        </FormField>

        <FormField label="نوع تغییر" htmlFor="adjust-mode" required>
          <Select id="adjust-mode" name="mode" defaultValue="increment">
            <option value="increment">افزایش</option>
            <option value="decrement">کاهش</option>
            <option value="set">تنظیم مقدار</option>
          </Select>
        </FormField>

        <FormField label="مقدار" htmlFor="adjust-quantity" required>
          <Input
            id="adjust-quantity"
            name="quantity"
            type="number"
            min={0}
            defaultValue={1}
            required
          />
        </FormField>

        <FormField label="دلیل" htmlFor="adjust-reason" required>
          <Input
            id="adjust-reason"
            name="reason"
            placeholder="دلیل تغییر موجودی"
            required
          />
        </FormField>
      </div>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت تغییر موجودی
      </Button>
    </form>
  )
}
