"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  Checkbox,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/ui"

import {
  createCategoryAction,
  updateCategoryAction,
} from "../actions"
import type {
  AdminCategoryItem,
  CategoryActionState,
} from "../types"

const initialState: CategoryActionState = {
  success: false,
}

interface Option {
  id: string
  label: string
}

export default function CategoryForm({
  mode,
  category,
  categories,
}: {
  mode: "create" | "edit"
  category?: AdminCategoryItem
  categories: Option[]
}) {
  const router = useRouter()
  const action =
    mode === "create" ? createCategoryAction : updateCategoryAction

  const [state, formAction, isPending] = useActionState(
    action,
    initialState
  )

  const errors = state.success ? undefined : state.errors

  useEffect(() => {
    if (state.success) {
      router.push("/admin/categories")
      router.refresh()
    }
  }, [state, router])

  return (
    <form action={formAction} className="space-y-6">
      {mode === "edit" && category && (
        <input type="hidden" name="id" value={category.id} />
      )}

      {state.message && !state.success && (
        <p
          role="status"
          className="rounded-xl border border-danger/25 bg-danger-soft p-4 text-sm leading-7 text-danger-strong"
        >
          {state.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm xl:col-span-2">
          <h2 className="font-bold text-foreground">اطلاعات دسته‌بندی</h2>

          <FormField label="نام" required error={errors?.name?.[0]}>
            <Input
              name="name"
              defaultValue={category?.name ?? ""}
              error={Boolean(errors?.name?.length)}
            />
          </FormField>

          <FormField
            label="اسلاگ"
            description="در صورت خالی بودن به صورت خودکار ساخته می‌شود."
            error={errors?.slug?.[0]}
          >
            <Input
              name="slug"
              defaultValue={category?.slug ?? ""}
              placeholder="digital-accessories"
              dir="ltr"
            />
          </FormField>

          <FormField label="دسته والد" error={errors?.parentId?.[0]}>
            <Select
              name="parentId"
              defaultValue={category?.parentId ?? ""}
            >
              <option value="">بدون والد</option>

              {categories.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="تصویر" error={errors?.image?.[0]}>
            <Input
              name="image"
              defaultValue={category?.image ?? ""}
              placeholder="https://... یا /uploads/..."
              dir="ltr"
            />
          </FormField>

          <FormField label="توضیحات" error={errors?.description?.[0]}>
            <Textarea
              name="description"
              rows={5}
              defaultValue={category?.description ?? ""}
            />
          </FormField>
        </div>

        <div className="space-y-5">
          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">نمایش</h2>

            <FormField label="ترتیب نمایش" error={errors?.sortOrder?.[0]}>
              <Input
                name="sortOrder"
                type="number"
                min={0}
                defaultValue={category?.sortOrder ?? 0}
              />
            </FormField>

            <Checkbox
              name="isActive"
              value="true"
              label="دسته‌بندی فعال باشد"
              defaultChecked={category?.isActive ?? true}
            />
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">SEO</h2>

            <FormField label="عنوان SEO" error={errors?.seoTitle?.[0]}>
              <Input
                name="seoTitle"
                defaultValue={category?.seoTitle ?? ""}
              />
            </FormField>

            <FormField
              label="توضیحات SEO"
              error={errors?.seoDescription?.[0]}
            >
              <Textarea
                name="seoDescription"
                rows={4}
                defaultValue={category?.seoDescription ?? ""}
              />
            </FormField>
          </section>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.push("/admin/categories")}
        >
          انصراف
        </Button>

        <Button type="submit" disabled={isPending} loading={isPending}>
          {isPending
            ? "در حال ذخیره..."
            : mode === "create"
              ? "ایجاد دسته‌بندی"
              : "ذخیره تغییرات"}
        </Button>
      </div>
    </form>
  )
}
