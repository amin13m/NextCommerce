"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { Button, Checkbox, FormField, FormMessage, Input } from "@/components/ui"

import { createAddressAction } from "../actions/create-address"
import { updateAddressAction } from "../actions/update-address"
import type { AddressData, ProfileActionState } from "../types"

const initialState: ProfileActionState = { success: false }

interface AddressFormProps {
  address?: AddressData
  onDone?: () => void
}

export default function AddressForm({ address, onDone }: AddressFormProps) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    address ? updateAddressAction : createAddressAction,
    initialState
  )

  useEffect(() => {
    if (!state.success) return

    router.refresh()
    onDone?.()
  }, [state.success, router, onDone])

  return (
    <form action={action} className="space-y-4 rounded-2xl border border-border bg-muted/20 p-4">
      {address && (
        <input type="hidden" name="addressId" value={address.id} />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="شهر"
          htmlFor={`address-city-${address?.id ?? "new"}`}
          required
          error={state.fieldErrors?.city?.[0]}
        >
          <Input
            id={`address-city-${address?.id ?? "new"}`}
            name="city"
            defaultValue={address?.city ?? ""}
            required
          />
        </FormField>

        <FormField
          label="کد پستی"
          htmlFor={`address-postal-${address?.id ?? "new"}`}
          required
          error={state.fieldErrors?.postalCode?.[0]}
        >
          <Input
            id={`address-postal-${address?.id ?? "new"}`}
            name="postalCode"
            defaultValue={address?.postalCode ?? ""}
            inputMode="numeric"
            dir="ltr"
            placeholder="1234567890"
            required
          />
        </FormField>
      </div>

      <FormField
        label="نشانی"
        htmlFor={`address-street-${address?.id ?? "new"}`}
        required
        error={state.fieldErrors?.street?.[0]}
      >
        <Input
          id={`address-street-${address?.id ?? "new"}`}
          name="street"
          defaultValue={address?.street ?? ""}
          required
        />
      </FormField>

      <Checkbox
        name="isDefault"
        label="این آدرس پیش‌فرض باشد"
        defaultChecked={address?.isDefault ?? false}
      />

      {state.message && (
        <FormMessage
          message={state.message}
          type={state.success ? "success" : "error"}
        />
      )}

      <div className="flex items-center justify-end gap-2">
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            انصراف
          </Button>
        )}

        <Button type="submit" loading={pending} disabled={pending} size="sm">
          {address ? "ذخیره آدرس" : "افزودن آدرس"}
        </Button>
      </div>
    </form>
  )
}
