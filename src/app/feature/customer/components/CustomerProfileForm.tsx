"use client"

import { useActionState } from "react"

import { Button, Input } from "@/components/ui"

import { updateCustomerProfileAction } from "../actions/admin"
import type { CustomerMutationResult } from "../types"

const initialState: CustomerMutationResult = { success: false, message: "" }

export default function CustomerProfileForm({
  customer,
}: {
  customer: { id: number; name: string; email: string; phone: string | null }
}) {
  const [state, action, pending] = useActionState(
    updateCustomerProfileAction,
    initialState
  )

  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={customer.id} />

      <div className="space-y-1.5">
        <label htmlFor="customer-name" className="text-xs font-semibold">
          نام
        </label>
        <Input
          id="customer-name"
          name="name"
          required
          maxLength={120}
          defaultValue={customer.name}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="customer-email" className="text-xs font-semibold">
          ایمیل
        </label>
        <Input
          id="customer-email"
          name="email"
          type="email"
          dir="ltr"
          required
          defaultValue={customer.email}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="customer-phone" className="text-xs font-semibold">
          تلفن
        </label>
        <Input
          id="customer-phone"
          name="phone"
          dir="ltr"
          defaultValue={customer.phone ?? ""}
          placeholder="09xxxxxxxxx"
        />
      </div>

      <Button type="submit" size="sm" loading={pending}>
        ذخیره اطلاعات
      </Button>

      {state.message && (
        <p
          role="alert"
          className={`text-xs font-semibold ${
            state.success ? "text-success-strong" : "text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  )
}
