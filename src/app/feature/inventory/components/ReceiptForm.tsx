"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/ui"

import {
  confirmReceiptAction,
  createReceiptAction,
} from "../actions/receive-stock"
import type {
  InventoryOperationResult,
  StockOption,
} from "../operations-types"

const initial: InventoryOperationResult = { success: false, message: "" }

export function StockOptionsSelect({
  options,
  id,
}: {
  options: StockOption[]
  id: string
}) {
  return (
    <Select id={id} name="stockKey" defaultValue="" required>
      <option value="" disabled>
        انتخاب محصول / تنوع
      </option>
      {options.map((option) => (
        <option
          key={`${option.productId}:${option.variantId ?? "base"}`}
          value={`${option.productId}:${option.variantId ?? ""}`}
        >
          {option.productName}
          {option.variantLabel ? ` — ${option.variantLabel}` : ""} (
          {option.productSku})
        </option>
      ))}
    </Select>
  )
}

export function parseStockKey(value: FormDataEntryValue | null) {
  const raw = String(value ?? "")
  const [productIdRaw, variantIdRaw] = raw.split(":")

  return {
    productId: Number(productIdRaw),
    variantId: variantIdRaw ? Number(variantIdRaw) : null,
  }
}

export function ReceiptForm({
  warehouses,
  options,
}: {
  warehouses: Array<{ id: number; name: string; isDefault: boolean }>
  options: StockOption[]
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    createReceiptAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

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
        <FormField label="انبار" htmlFor="receipt-warehouse" required>
          <Select id="receipt-warehouse" name="warehouseId" required>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
                {warehouse.isDefault ? " (پیش‌فرض)" : ""}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="محصول / تنوع" htmlFor="receipt-stock" required>
          <StockOptionsSelect options={options} id="receipt-stock" />
        </FormField>

        <FormField label="تعداد" htmlFor="receipt-quantity" required>
          <Input
            id="receipt-quantity"
            name="quantity"
            type="number"
            min={1}
            defaultValue={1}
            required
          />
        </FormField>

        <FormField label="شماره رسید / مرجع" htmlFor="receipt-reference">
          <Input
            id="receipt-reference"
            name="reference"
            dir="ltr"
            placeholder="اختیاری"
          />
        </FormField>
      </div>

      <FormField label="توضیحات" htmlFor="receipt-note">
        <Textarea
          id="receipt-note"
          name="note"
          className="min-h-20"
          placeholder="اختیاری"
        />
      </FormField>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت رسید (در انتظار تأیید)
      </Button>
    </form>
  )
}

export function ConfirmReceiptButton({
  receiptId,
  productId,
}: {
  receiptId: number
  productId: number
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    confirmReceiptAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm("تأیید این رسید موجودی انبار را افزایش می‌دهد. ادامه می‌دهید؟")) {
          event.preventDefault()
        }
      }}
    >
      <input type="hidden" name="receiptId" value={receiptId} />
      <input type="hidden" name="productId" value={productId} />

      <Button
        type="submit"
        size="sm"
        disabled={isPending}
        loading={isPending}
      >
        تأیید رسید
      </Button>

      {state.message && !state.success && (
        <span className="mt-1 block text-[10px] text-danger-strong">
          {state.message}
        </span>
      )}
    </form>
  )
}
