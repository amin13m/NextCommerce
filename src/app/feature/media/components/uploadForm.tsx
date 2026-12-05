"use client"

import { useActionState } from "react"

import { Button, Input } from "@/components/ui"

import { uploadAction, type MediaUploadState } from "../actions/upload"

const initialState: MediaUploadState = { success: false, message: "" }

export default function UploadForm({ productId }: { productId: number }) {
  const [state, action, pending] = useActionState(uploadAction, initialState)

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="productId" value={productId} />

      <Input name="image" type="file" accept="image/*" required />

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isPrimary" className="h-4 w-4 accent-primary" />
        تصویر اصلی محصول
      </label>

      <Button type="submit" loading={pending}>
        بارگذاری تصویر
      </Button>

      {state.message && (
        <p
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
