"use client"

import { useActionState } from "react"

import { Button, Input, Select } from "@/components/ui"

import { uploadLibraryMediaAction } from "../actions/admin"
import type { MediaMutationResult } from "../admin-types"

const initialState: MediaMutationResult = { success: false, message: "" }

const MEDIA_TYPES = [
  { value: "product_image", label: "تصویر محصول" },
  { value: "category_image", label: "تصویر دسته‌بندی" },
  { value: "brand_logo", label: "لوگوی برند" },
  { value: "banner_image", label: "تصویر بنر" },
  { value: "hero_image", label: "تصویر هدر" },
  { value: "profile_image", label: "تصویر پروفایل" },
  { value: "review_image", label: "تصویر نظر" },
  { value: "payment_proof", label: "رسید پرداخت" },
]

export default function MediaUploadForm() {
  const [state, action, pending] = useActionState(
    uploadLibraryMediaAction,
    initialState
  )

  return (
    <form
      action={action}
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[200px_1fr_auto]"
    >
      <div>
        <label htmlFor="mediaType" className="sr-only">
          نوع رسانه
        </label>
        <Select id="mediaType" name="mediaType" defaultValue="product_image">
          {MEDIA_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label htmlFor="file" className="sr-only">
          فایل تصویر
        </label>
        <Input
          id="file"
          name="file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
        />
      </div>

      <Button type="submit" loading={pending}>
        بارگذاری
      </Button>

      {state.message && (
        <p
          className={`sm:col-span-3 text-xs font-semibold ${
            state.success ? "text-success-strong" : "text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  )
}
