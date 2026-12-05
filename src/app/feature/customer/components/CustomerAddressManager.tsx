"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { Button, Input } from "@/components/ui"

import {
  deleteCustomerAddressAction,
  saveCustomerAddressAction,
} from "../actions/admin"
import type { CustomerMutationResult } from "../types"

const initialState: CustomerMutationResult = { success: false, message: "" }

export interface CustomerAddressItem {
  id: number
  city: string
  street: string
  postalCode: string
  isDefault: boolean
}

export default function CustomerAddressManager({
  userId,
  addresses,
}: {
  userId: number
  addresses: CustomerAddressItem[]
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<CustomerAddressItem | null>(null)
  const [state, setState] = useState<CustomerMutationResult>(initialState)
  const [isPending, startTransition] = useTransition()
  const [pending, startSubmit] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function save(formData: FormData) {
    setError(null)
    startSubmit(async () => {
      const result = await saveCustomerAddressAction(initialState, formData)
      setState(result)

      if (result.success) {
        setEditing(null)
        router.refresh()
      }
    })
  }

  function remove(addressId: number) {
    if (!window.confirm("این آدرس حذف شود؟")) return

    setError(null)
    startTransition(async () => {
      const result = await deleteCustomerAddressAction(userId, addressId)

      if (!result.success) {
        setError(result.message)
        return
      }

      router.refresh()
    })
  }

  const formAddress = editing

  return (
    <div className="mt-4 space-y-3">
      {addresses.length === 0 && !editing && (
        <p className="text-xs text-muted-foreground">آدرسی ثبت نشده است.</p>
      )}

      {addresses.map((address) => (
        <div
          key={address.id}
          className="rounded-xl border border-border bg-muted/40 p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold text-foreground">
                {address.city}
                {address.isDefault && (
                  <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[9px] font-bold text-primary-strong">
                    پیش‌فرض
                  </span>
                )}
              </p>
              <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
                {address.street}
                <br />
                کد پستی: {address.postalCode}
              </p>
            </div>

            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing(address)}
              >
                ویرایش
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => remove(address.id)}
                className="text-danger-strong hover:bg-danger-soft"
              >
                حذف
              </Button>
            </div>
          </div>
        </div>
      ))}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          save(new FormData(event.currentTarget))
        }}
        className="space-y-2 rounded-xl border border-dashed border-border p-3"
      >
        <input type="hidden" name="userId" value={userId} />
        {formAddress && (
          <input type="hidden" name="addressId" value={formAddress.id} />
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="address-city" className="text-[11px] font-semibold">
              شهر
            </label>
            <Input
              id="address-city"
              name="city"
              required
              defaultValue={formAddress?.city ?? ""}
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="address-postal"
              className="text-[11px] font-semibold"
            >
              کد پستی (۱۰ رقم)
            </label>
            <Input
              id="address-postal"
              name="postalCode"
              required
              dir="ltr"
              inputMode="numeric"
              pattern="\d{10}"
              defaultValue={formAddress?.postalCode ?? ""}
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="address-street" className="text-[11px] font-semibold">
            نشانی
          </label>
          <Input
            id="address-street"
            name="street"
            required
            defaultValue={formAddress?.street ?? ""}
            className="h-9 text-xs"
          />
        </div>

        <label className="flex items-center gap-2 text-[11px] font-semibold">
          <input
            type="checkbox"
            name="isDefault"
            defaultChecked={formAddress?.isDefault ?? addresses.length === 0}
            className="h-4 w-4 accent-primary"
          />
          آدرس پیش‌فرض
        </label>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" loading={pending}>
            {formAddress ? "ذخیره آدرس" : "افزودن آدرس"}
          </Button>

          {formAddress && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(null)}
            >
              انصراف
            </Button>
          )}
        </div>

        {state.message && (
          <p
            role="alert"
            className={`text-[11px] font-semibold ${
              state.success ? "text-success-strong" : "text-danger-strong"
            }`}
          >
            {state.message}
          </p>
        )}

        {error && (
          <p className="text-[11px] font-semibold text-danger-strong">{error}</p>
        )}
      </form>
    </div>
  )
}
