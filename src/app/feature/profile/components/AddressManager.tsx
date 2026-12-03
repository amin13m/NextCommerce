"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react"

import { Badge, Button, Card, CardContent } from "@/components/ui"

import { deleteAddressAction } from "../actions/delete-address"
import { setDefaultAddressAction } from "../actions/set-default-address"
import type { AddressData } from "../types"
import AddressForm from "./AddressForm"

interface AddressManagerProps {
  addresses: AddressData[]
}

export default function AddressManager({ addresses }: AddressManagerProps) {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [message, setMessage] = useState<{
    success: boolean
    text: string
  } | null>(null)
  const [pending, startTransition] = useTransition()

  const remove = (address: AddressData) => {
    if (!window.confirm("این آدرس حذف شود؟")) return

    startTransition(async () => {
      const result = await deleteAddressAction(address.id)
      setMessage({ success: result.success, text: result.message ?? "" })
      router.refresh()
    })
  }

  const makeDefault = (address: AddressData) => {
    startTransition(async () => {
      const result = await setDefaultAddressAction(address.id)
      setMessage({ success: result.success, text: result.message ?? "" })
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">آدرس‌های من</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            آدرس پیش‌فرض در سفارش‌های بعدی استفاده می‌شود.
          </p>
        </div>

        {!creating && (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingId(null)
              setCreating(true)
            }}
          >
            <Plus className="h-4 w-4" />
            آدرس جدید
          </Button>
        )}
      </div>

      {message && (
        <p
          role={message.success ? "status" : "alert"}
          className={
            message.success
              ? "rounded-xl border border-success/20 bg-success-soft px-3 py-2 text-sm text-success-strong"
              : "rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          }
        >
          {message.text}
        </p>
      )}

      {creating && (
        <AddressForm
          onDone={() => {
            setCreating(false)
          }}
        />
      )}

      {addresses.length === 0 && !creating && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">هنوز آدرسی ثبت نکرده‌اید</p>
              <p className="mt-1 text-sm text-muted-foreground">
                برای تکمیل حساب و ثبت سفارش، اولین آدرس خود را اضافه کنید.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {addresses.map((address) => (
          <Card key={address.id}>
            <CardContent className="space-y-4">
              {editingId === address.id ? (
                <AddressForm
                  address={address}
                  onDone={() => setEditingId(null)}
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <MapPin className="h-4 w-4" />
                      </span>

                      <div className="space-y-1 text-sm">
                        <p className="font-semibold">{address.city}</p>
                        <p className="text-muted-foreground">{address.street}</p>
                        <p className="text-xs text-muted-foreground" dir="ltr">
                          {address.postalCode}
                        </p>
                      </div>
                    </div>

                    {address.isDefault && (
                      <Badge variant="success">
                        <Star className="ml-1 h-3 w-3" />
                        پیش‌فرض
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                    {!address.isDefault && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => makeDefault(address)}
                      >
                        <Star className="h-4 w-4" />
                        پیش‌فرض
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setCreating(false)
                        setEditingId(address.id)
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                      ویرایش
                    </Button>

                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={pending}
                      onClick={() => remove(address)}
                    >
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
