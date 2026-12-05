"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Checkbox,
  FormField,
  Input,
  Textarea,
} from "@/components/ui"

import { saveWarehouseAction } from "../actions/warehouses"
import type { InventoryOperationResult } from "../operations-types"

const initial: InventoryOperationResult = { success: false, message: "" }

export function WarehouseForm({
  warehouse,
}: {
  warehouse?: {
    id: number
    name: string
    code: string
    city: string | null
    address: string | null
    phone: string | null
    isActive: boolean
    isDefault: boolean
  }
}) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(
    saveWarehouseAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={formAction} className="space-y-4">
      {warehouse && <input type="hidden" name="id" value={warehouse.id} />}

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
        <FormField label="نام انبار" htmlFor={`warehouse-name-${warehouse?.id ?? "new"}`} required>
          <Input
            id={`warehouse-name-${warehouse?.id ?? "new"}`}
            name="name"
            defaultValue={warehouse?.name ?? ""}
            required
            maxLength={120}
          />
        </FormField>

        <FormField label="کد انبار" htmlFor={`warehouse-code-${warehouse?.id ?? "new"}`} required>
          <Input
            id={`warehouse-code-${warehouse?.id ?? "new"}`}
            name="code"
            dir="ltr"
            defaultValue={warehouse?.code ?? ""}
            required
            maxLength={40}
            placeholder="MAIN"
          />
        </FormField>

        <FormField label="شهر" htmlFor={`warehouse-city-${warehouse?.id ?? "new"}`}>
          <Input
            id={`warehouse-city-${warehouse?.id ?? "new"}`}
            name="city"
            defaultValue={warehouse?.city ?? ""}
          />
        </FormField>

        <FormField label="تلفن" htmlFor={`warehouse-phone-${warehouse?.id ?? "new"}`}>
          <Input
            id={`warehouse-phone-${warehouse?.id ?? "new"}`}
            name="phone"
            dir="ltr"
            defaultValue={warehouse?.phone ?? ""}
          />
        </FormField>
      </div>

      <FormField label="نشانی" htmlFor={`warehouse-address-${warehouse?.id ?? "new"}`}>
        <Textarea
          id={`warehouse-address-${warehouse?.id ?? "new"}`}
          name="address"
          className="min-h-20"
          defaultValue={warehouse?.address ?? ""}
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
        <div className="flex flex-wrap gap-4">
          <Checkbox
            name="isActive"
            label="انبار فعال"
            defaultChecked={warehouse?.isActive ?? true}
          />
          <Checkbox
            name="isDefault"
            label="انبار پیش‌فرض"
            defaultChecked={warehouse?.isDefault ?? false}
          />
        </div>

        <Button type="submit" disabled={isPending} loading={isPending}>
          {warehouse ? "ذخیره تغییرات" : "ایجاد انبار"}
        </Button>
      </div>
    </form>
  )
}
