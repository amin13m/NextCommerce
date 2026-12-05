"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"

import {
  Button,
  Card,
  CardContent,
  Input,
  Select,
  Textarea,
} from "@/components/ui"

import {
  createBrandAdminAction,
  updateBrandAdminAction,
} from "../actions/admin"
import type {
  AdminBrandListItem,
  BrandAdminMutationResult,
} from "../types"

const initialState: BrandAdminMutationResult = {
  success: false,
  message: "",
}

export default function BrandAdminForm({
  brand,
  mediaOptions,
}: {
  brand?: AdminBrandListItem
  mediaOptions: Array<{ id: number; originalName: string; url: string }>
}) {
  const router = useRouter()
  const action = brand ? updateBrandAdminAction : createBrandAdminAction
  const [state, formAction, pending] = useActionState(action, initialState)

  useEffect(() => {
    if (state.success) {
      router.push("/admin/brands")
      router.refresh()
    }
  }, [state.success, router])

  return (
    <form action={formAction} className="space-y-5">
      {brand && <input type="hidden" name="id" value={brand.id} />}

      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-semibold">
              نام برند
            </label>
            <Input
              id="name"
              name="name"
              required
              maxLength={80}
              defaultValue={brand?.name ?? ""}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="slug" className="text-sm font-semibold">
              اسلاگ (اختیاری)
            </label>
            <Input
              id="slug"
              name="slug"
              dir="ltr"
              maxLength={120}
              defaultValue={brand?.slug ?? ""}
              placeholder="auto-generated"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="description" className="text-sm font-semibold">
              توضیحات
            </label>
            <Textarea
              id="description"
              name="description"
              rows={3}
              maxLength={2000}
              defaultValue={brand?.description ?? ""}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="website" className="text-sm font-semibold">
              وب‌سایت
            </label>
            <Input
              id="website"
              name="website"
              dir="ltr"
              maxLength={300}
              defaultValue={brand?.website ?? ""}
              placeholder="https://example.com"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="logoMediaId" className="text-sm font-semibold">
              لوگوی برند
            </label>
            <Select
              id="logoMediaId"
              name="logoMediaId"
              defaultValue={brand?.logoMediaId ?? ""}
            >
              <option value="">بدون لوگو</option>
              {mediaOptions.map((media) => (
                <option key={media.id} value={media.id}>
                  {media.originalName}
                </option>
              ))}
            </Select>

            {brand?.logoUrl && (
              <div className="relative mt-2 h-16 w-16 overflow-hidden rounded-xl border border-border bg-muted">
                <Image
                  src={brand.logoUrl}
                  alt={brand.name}
                  fill
                  unoptimized
                  sizes="64px"
                  className="object-contain p-1"
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="seoTitle" className="text-sm font-semibold">
              عنوان SEO
            </label>
            <Input
              id="seoTitle"
              name="seoTitle"
              maxLength={120}
              defaultValue={brand?.seoTitle ?? ""}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="seoDescription" className="text-sm font-semibold">
              توضیح SEO
            </label>
            <Textarea
              id="seoDescription"
              name="seoDescription"
              rows={2}
              maxLength={300}
              defaultValue={brand?.seoDescription ?? ""}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={brand?.isActive ?? true}
              className="h-4 w-4 accent-primary"
            />
            برند فعال باشد
          </label>
        </CardContent>
      </Card>

      {state.message && (
        <p
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm ${
            state.success
              ? "border border-success/20 bg-success-soft text-success-strong"
              : "border border-danger/20 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {brand ? "ذخیره تغییرات" : "ایجاد برند"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/brands")}
        >
          انصراف
        </Button>
      </div>
    </form>
  )
}
