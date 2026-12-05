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

import { createBannerAction, updateBannerAction } from "../actions"
import type { AdminBannerListItem, BannerMutationResult } from "../types"

const initialState: BannerMutationResult = { success: false, message: "" }

function toLocalInput(date: Date | null | undefined): string {
  if (!date) return ""
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60 * 1000)
  return local.toISOString().slice(0, 16)
}

export default function BannerForm({
  banner,
  mediaOptions,
}: {
  banner?: AdminBannerListItem
  mediaOptions: Array<{ id: number; originalName: string; url: string }>
}) {
  const router = useRouter()
  const action = banner ? updateBannerAction : createBannerAction
  const [state, formAction, pending] = useActionState(action, initialState)

  useEffect(() => {
    if (state.success) {
      router.push("/admin/content")
      router.refresh()
    }
  }, [state.success, router])

  return (
    <form action={formAction} className="space-y-5">
      {banner && <input type="hidden" name="id" value={banner.id} />}

      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="title" className="text-sm font-semibold">
              عنوان
            </label>
            <Input
              id="title"
              name="title"
              required
              maxLength={160}
              defaultValue={banner?.title ?? ""}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="subtitle" className="text-sm font-semibold">
              زیرعنوان
            </label>
            <Textarea
              id="subtitle"
              name="subtitle"
              rows={2}
              maxLength={400}
              defaultValue={banner?.subtitle ?? ""}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="placement" className="text-sm font-semibold">
              جایگاه
            </label>
            <Select
              id="placement"
              name="placement"
              defaultValue={banner?.placement ?? "promotional"}
            >
              <option value="hero">هدر اصلی</option>
              <option value="promotional">بنر تبلیغاتی</option>
            </Select>
            <p className="text-[10px] text-muted-foreground">
              در هر جایگاه فقط یک بنر فعال نمایش داده می‌شود.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="sortOrder" className="text-sm font-semibold">
              ترتیب نمایش
            </label>
            <Input
              id="sortOrder"
              name="sortOrder"
              type="number"
              defaultValue={banner?.sortOrder ?? 0}
              dir="ltr"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="mediaId" className="text-sm font-semibold">
              تصویر از کتابخانه
            </label>
            <Select
              id="mediaId"
              name="mediaId"
              defaultValue={banner?.mediaId ?? ""}
            >
              <option value="">بدون تصویر کتابخانه</option>
              {mediaOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.originalName}
                </option>
              ))}
            </Select>

            {banner?.imageUrl && (
              <div className="relative mt-2 h-16 w-24 overflow-hidden rounded-lg border border-border bg-muted">
                <Image
                  src={banner.imageUrl}
                  alt={banner.title}
                  fill
                  unoptimized
                  sizes="96px"
                  className="object-cover"
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="imageUrl" className="text-sm font-semibold">
              یا آدرس تصویر
            </label>
            <Input
              id="imageUrl"
              name="imageUrl"
              dir="ltr"
              defaultValue={banner?.imageUrl ?? ""}
              placeholder="/uploads/banner.webp"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="linkUrl" className="text-sm font-semibold">
              لینک مقصد
            </label>
            <Input
              id="linkUrl"
              name="linkUrl"
              dir="ltr"
              defaultValue={banner?.linkUrl ?? ""}
              placeholder="/products?discount=true"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="startsAt" className="text-sm font-semibold">
              شروع نمایش
            </label>
            <Input
              id="startsAt"
              name="startsAt"
              type="datetime-local"
              defaultValue={toLocalInput(banner?.startsAt)}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="endsAt" className="text-sm font-semibold">
              پایان نمایش
            </label>
            <Input
              id="endsAt"
              name="endsAt"
              type="datetime-local"
              defaultValue={toLocalInput(banner?.endsAt)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={banner?.isActive ?? true}
              className="h-4 w-4 accent-primary"
            />
            بنر فعال باشد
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
          {banner ? "ذخیره تغییرات" : "ایجاد بنر"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/content")}
        >
          انصراف
        </Button>
      </div>
    </form>
  )
}
