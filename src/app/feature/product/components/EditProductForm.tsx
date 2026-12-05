"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  useActionState,
  useEffect,
  useState,
} from "react"

import {
  Button,
  Checkbox,
  EditableList,
  FileDropzone,
  FormField,
  Input,
  ItemSelector,
  Select,
  Textarea,
} from "@/components/ui"

import { updateProductAction } from "../actions/update-product"
import type {
  AdminProductDetail,
  ProductMutationResult,
} from "../types"

interface CategoryOption {
  id: string
  label: string
}

const initialState: ProductMutationResult = {
  success: false,
  message: "",
}

export default function EditProductForm({
  product,
  categories,
}: {
  product: AdminProductDetail
  categories: CategoryOption[]
}) {
  const router = useRouter()

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    product.categoryIds.map(String)
  )

  const [tags, setTags] = useState<string[]>(product.tagNames)

  const [state, formAction, isPending] = useActionState(
    updateProductAction,
    initialState
  )

  const errors = state.success ? undefined : state.errors

  useEffect(() => {
    if (state.success) {
      router.push("/admin/products")
    }
  }, [state, router])

  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-6">
      <input type="hidden" name="id" value={product.id} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            ویرایش محصول
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {product.name} — {product.sku}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              router.push(`/admin/products/${product.id}/variants`)
            }
          >
            مدیریت تنوع‌ها
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={() => router.push("/admin/products")}
          >
            انصراف
          </Button>

          <Button
            type="submit"
            disabled={isPending}
            loading={isPending}
          >
            {isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </Button>
        </div>
      </div>

      {state.message && (
        <p
          role="status"
          className={`rounded-xl border p-4 text-sm leading-7 ${
            state.success
              ? "border-success/25 bg-success-soft text-success-strong"
              : "border-danger/25 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">اطلاعات محصول</h2>

            <FormField label="نام محصول" required error={errors?.name?.[0]}>
              <Input
                name="name"
                defaultValue={product.name}
                error={Boolean(errors?.name?.length)}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="برند" error={errors?.brand?.[0]}>
                <Input
                  name="brand"
                  defaultValue={product.brand ?? ""}
                  placeholder="Apple"
                />
              </FormField>

              <FormField label="وضعیت" error={errors?.status?.[0]}>
                <Select name="status" defaultValue={product.status}>
                  <option value="draft">پیش‌نویس</option>
                  <option value="active">فعال</option>
                  <option value="archived">آرشیو</option>
                </Select>
              </FormField>
            </div>

            <FormField
              label="توضیحات کوتاه"
              error={errors?.shortDescription?.[0]}
            >
              <Input
                name="shortDescription"
                defaultValue={product.shortDescription ?? ""}
              />
            </FormField>

            <FormField
              label="توضیحات کامل"
              error={errors?.description?.[0]}
            >
              <Textarea
                name="description"
                rows={7}
                defaultValue={product.description ?? ""}
              />
            </FormField>
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">تصاویر</h2>

            {product.media.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {product.media.map((media) => (
                  <label
                    key={media.id}
                    className="group relative block overflow-hidden rounded-xl border border-border bg-muted"
                  >
                    <Image
                      src={media.url}
                      alt={media.originalName}
                      width={200}
                      height={200}
                      unoptimized
                      className="h-28 w-full object-cover"
                    />

                    {media.isPrimary && (
                      <span className="absolute right-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-[9px] font-bold text-primary-foreground">
                        اصلی
                      </span>
                    )}

                    <span className="flex items-center gap-2 bg-card p-2 text-[10px] font-semibold text-danger-strong">
                      <input
                        type="checkbox"
                        name="removeMediaIds"
                        value={media.id}
                        className="h-4 w-4 accent-danger"
                      />
                      حذف تصویر
                    </span>
                  </label>
                ))}
              </div>
            )}

            <FileDropzone name="images" multiple accept="image/*" />

            <p className="text-xs text-muted-foreground">
              تصاویر جدید به انتهای گالری اضافه می‌شوند. تصویر اصلی فعلی حفظ
              می‌شود.
            </p>
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">دسته‌بندی</h2>

            <FormField label="دسته‌بندی‌ها" error={errors?.categories?.[0]}>
              <ItemSelector
                items={categories}
                value={selectedCategories}
                onChange={setSelectedCategories}
              />

              {selectedCategories.map((categoryId) => (
                <input
                  key={categoryId}
                  type="hidden"
                  name="categories"
                  value={categoryId}
                />
              ))}
            </FormField>

            <FormField label="برچسب‌ها" error={errors?.tags?.[0]}>
              <EditableList
                items={tags}
                onChange={setTags}
                placeholder="نام برچسب"
              />

              {tags.map((tag) => (
                <input
                  key={tag}
                  type="hidden"
                  name="tags"
                  value={tag}
                />
              ))}
            </FormField>
          </section>
        </div>

        <div className="space-y-6">
          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">قیمت و موجودی</h2>

            <FormField label="قیمت" required error={errors?.price?.[0]}>
              <Input
                name="price"
                type="number"
                min={0}
                defaultValue={product.price}
                error={Boolean(errors?.price?.length)}
              />
            </FormField>

            <FormField label="تخفیف (٪)" error={errors?.discount?.[0]}>
              <Input
                name="discount"
                type="number"
                min={0}
                max={100}
                defaultValue={product.discount}
              />
            </FormField>

            <FormField
              label="موجودی"
              description="برای تغییر موجودی از بخش انبار نیز می‌توانید استفاده کنید."
              error={errors?.stock?.[0]}
            >
              <Input
                name="stock"
                type="number"
                min={0}
                defaultValue={product.stock}
              />
            </FormField>

            <div className="border-t border-border pt-4">
              <Checkbox
                name="isFeatured"
                label="محصول ویژه"
                defaultChecked={product.isFeatured}
              />
            </div>
          </section>

          <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">تنظیمات SEO</h2>

            <FormField label="عنوان SEO" error={errors?.seoTitle?.[0]}>
              <Input
                name="seoTitle"
                defaultValue={product.seoTitle ?? ""}
              />
            </FormField>

            <FormField
              label="توضیحات SEO"
              error={errors?.seoDescription?.[0]}
            >
              <Textarea
                name="seoDescription"
                rows={4}
                defaultValue={product.seoDescription ?? ""}
              />
            </FormField>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="font-bold text-foreground">شناسه‌ها</h2>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">شناسه محصول</dt>
                <dd className="font-semibold text-foreground">
                  {product.id.toLocaleString("fa-IR")}
                </dd>
              </div>

              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">اسلاگ</dt>
                <dd
                  className="max-w-[60%] truncate font-mono text-[10px] text-foreground"
                  title={product.slug}
                >
                  {product.slug}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </form>
  )
}
