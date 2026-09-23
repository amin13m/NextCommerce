"use client"

import { useState } from "react"

import { createProductAction } from "../actions/create-product"

import {
  Button,
  Input,
  Textarea,
  Select,
  Checkbox,
  FormField,
  Card,
  CardHeader,
  CardContent,
  FileDropzone,
  EditableList,
  ItemSelector,
} from "@/components/ui"

const categoryOptions = [
  { id: "phones", label: "موبایل" },
  { id: "laptops", label: "لپ‌تاپ" },
  { id: "accessories", label: "لوازم جانبی" },
]

export default function CreateProductForm() {
  const [categories, setCategories] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])

  return (
    <Card className="mx-auto w-full max-w-4xl">
      <CardHeader>
        <h1 className="text-2xl font-semibold">ایجاد محصول جدید</h1>
        <p className="text-sm text-muted-foreground">
          اطلاعات محصول، دسته‌بندی، تصاویر و تنظیمات سئو را وارد کنید.
        </p>
      </CardHeader>

      <CardContent>
        <form
          action={createProductAction as any}
          encType="multipart/form-data"
          className="space-y-8"
        >
          {/* اطلاعات پایه */}
          <section className="space-y-6">
            <h2 className="text-lg font-semibold">اطلاعات محصول</h2>

            <FormField label="نام محصول" required>
              <Input
                name="name"
                placeholder="مثال: آیفون 16 پرو"
                required
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="برند">
                <Input name="brand" placeholder="Apple" />
              </FormField>

              <FormField label="وضعیت">
                <Select name="status" defaultValue="draft">
                  <option value="draft">پیش‌نویس</option>
                  <option value="active">فعال</option>
                  <option value="archived">آرشیو</option>
                </Select>
              </FormField>
            </div>

            <FormField label="توضیحات کوتاه">
              <Input
                name="shortDescription"
                placeholder="خلاصه‌ای از محصول"
              />
            </FormField>

            <FormField label="توضیحات کامل">
              <Textarea
                name="description"
                rows={6}
                placeholder="توضیحات کامل محصول..."
              />
            </FormField>
          </section>

          {/* تصاویر */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-semibold">تصاویر محصول</h2>

            <FileDropzone
              multiple
              accept="image/*"
            />
          </section>

          {/* قیمت و موجودی */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-semibold">قیمت و موجودی</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="قیمت">
                <Input
                  name="price"
                  type="number"
                  placeholder="0"
                />
              </FormField>

              <FormField label="تخفیف (%)">
                <Input
                  name="discount"
                  type="number"
                  defaultValue={0}
                />
              </FormField>

              <FormField label="موجودی">
                <Input
                  name="stock"
                  type="number"
                  defaultValue={0}
                />
              </FormField>
            </div>
          </section>

          {/* دسته‌بندی و تگ */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-semibold">دسته‌بندی و تگ‌ها</h2>

            <FormField label="دسته‌بندی‌ها">
              <ItemSelector
                items={categoryOptions}
                value={categories}
                onChange={setCategories}
              />
            </FormField>

            <FormField label="تگ‌ها">
              <EditableList
                items={tags}
                onChange={setTags}
                placeholder="مثال: پرچمدار"
              />
            </FormField>
          </section>

          {/* SEO */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-semibold">تنظیمات SEO</h2>

            <FormField label="عنوان SEO">
              <Input
                name="seoTitle"
                placeholder="عنوان صفحه در موتورهای جستجو"
              />
            </FormField>

            <FormField label="توضیحات SEO">
              <Textarea
                name="seoDescription"
                rows={4}
                placeholder="توضیحات متا"
              />
            </FormField>
          </section>

          {/* تنظیمات */}
          <section className="space-y-4 border-t border-border pt-8">
            <h2 className="text-lg font-semibold">تنظیمات</h2>

            <Checkbox
              name="isFeatured"
              label="نمایش به عنوان محصول ویژه"
            />
          </section>

          {/* عملیات */}
          <div className="flex justify-end border-t border-border pt-8">
            <Button
              type="submit"
              size="lg"
              className="w-full sm:w-auto"
            >
              ایجاد محصول
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}