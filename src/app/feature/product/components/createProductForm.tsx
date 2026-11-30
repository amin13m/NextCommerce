"use client"

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
} from "react"
import type { FormEvent } from "react"

import { useRouter } from "next/navigation"

import { createProductAction } from "../actions/create-product"
import { createProductSchema } from "../schema"
import type {
  CreateProductActionState,
  CreateProductFieldErrors,
} from "../types"

import { normalizeTagNames } from "@/app/feature/tag/normalize"

import {
  Button,
  Input,
  Textarea,
  Select,
  Checkbox,
  FormField,
  FormNotification,
  Card,
  CardHeader,
  CardContent,
  FileDropzone,
  EditableList,
  ItemSelector,
} from "@/components/ui"

interface CategoryOption {
  id: string
  label: string
}

interface CreateProductFormProps {
  categories: CategoryOption[]
}

const initialState: CreateProductActionState = {
  status: "idle",
  success: false,
}

const NOTIFICATION_DURATION = 3200

interface Notification {
  key: string
  type: "success" | "error" | "info"
  message: string
}

const clientFieldMessages: Record<string, string> = {
  name: "نام محصول الزامی است و باید حداقل ۳ کاراکتر باشد.",
  price: "قیمت باید عددی صحیح و بزرگتر از صفر باشد.",
  discount: "تخفیف باید عددی صحیح بین ۰ تا ۱۰۰ باشد.",
  stock: "موجودی باید عددی صحیح و غیرمنفی باشد.",
  status: "وضعیت محصول معتبر نیست.",
  categories: "دستهبندی انتخابشده معتبر نیست.",
  tags: "تگها معتبر نیستند.",
  images: "تصاویر ارسالشده معتبر نیستند.",
}

function optionalString(
  formData: FormData,
  key: string
): string | undefined {
  const value = formData.get(key)

  if (typeof value !== "string") {
    return undefined
  }

  const trimmed = value.trim()

  return trimmed.length > 0 ? trimmed : undefined
}

export function validateFormData(
  formData: FormData
): CreateProductFieldErrors | null {
  const result = createProductSchema.safeParse({
    name: formData.get("name"),
    brand: optionalString(formData, "brand"),
    shortDescription: optionalString(
      formData,
      "shortDescription"
    ),
    description: optionalString(formData, "description"),
    price: formData.get("price"),
    discount: formData.get("discount"),
    stock: formData.get("stock"),
    status: formData.get("status"),
    isFeatured: formData.get("isFeatured") === "on",
    seoTitle: optionalString(formData, "seoTitle"),
    seoDescription: optionalString(formData, "seoDescription"),
    categories: formData.getAll("categories"),
    tags: normalizeTagNames(
      formData
        .getAll("tags")
        .filter(
          (value): value is string =>
            typeof value === "string"
        )
    ),
    images: formData
      .getAll("images")
      .filter(
        (value): value is File =>
          value instanceof File && value.size > 0
      ),
  })

  if (result.success) {
    return null
  }

  const errors = result.error.flatten()
  const fieldErrors = errors.fieldErrors as Record<
    string,
    string[] | undefined
  >

  for (const [field, messages] of Object.entries(
    fieldErrors
  )) {
    if (messages?.length) {
      fieldErrors[field] = [
        clientFieldMessages[field] ?? messages[0],
      ]
    }
  }

  if (errors.formErrors.length > 0) {
    errors.formErrors = [
      "اطلاعات واردشده معتبر نیست.",
    ]
  }

  return errors
}

export default function CreateProductForm({
  categories,
}: CreateProductFormProps) {
  const router = useRouter()
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [clientErrors, setClientErrors] =
    useState<CreateProductFieldErrors | null>(null)
  const [clientNotification, setClientNotification] =
    useState<Notification | null>(null)
  const [dismissedKey, setDismissedKey] = useState<
    string | null
  >(null)

  const [state, formAction, isPending] = useActionState(
    createProductAction,
    initialState
  )
  const [submissionBaseline, setSubmissionBaseline] =
    useState<CreateProductActionState>(initialState)

  const serverNotification = useMemo<Notification | null>(() => {
    if (isPending || state === submissionBaseline) {
      return null
    }

    if (state.status === "success") {
      return {
        key: "server-success",
        type: "success",
        message:
          state.message ?? "محصول با موفقیت ایجاد شد.",
      }
    }

    if (state.status === "error") {
      return {
        key: "server-error",
        type: "error",
        message:
          state.message ??
          "لطفاً فیلدهای الزامی را بررسی کنید.",
      }
    }

    return null
  }, [state, isPending, submissionBaseline])

  const pendingNotification = useMemo<Notification | null>(() => {
    if (!isPending) {
      return null
    }

    return {
      key: "pending-info",
      type: "info",
      message: "در حال ایجاد محصول...",
    }
  }, [isPending])

  const notification = useMemo(() => {
    if (
      clientNotification &&
      dismissedKey !== clientNotification.key
    ) {
      return clientNotification
    }

    if (
      serverNotification &&
      dismissedKey !== serverNotification.key
    ) {
      return serverNotification
    }

    if (pendingNotification) {
      return pendingNotification
    }

    return null
  }, [
    clientNotification,
    serverNotification,
    pendingNotification,
    dismissedKey,
  ])

  const activeErrors =
    clientErrors ?? (isPending ? undefined : state.errors)
  const fieldErrors = activeErrors?.fieldErrors
  const normalizedTags = normalizeTagNames(tags)

  function handleTagsChange(nextTags: string[]) {
    setTags(normalizeTagNames(nextTags))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setSubmissionBaseline(state)
    const formData = new FormData(event.currentTarget)
    const errors = validateFormData(formData)

    if (errors) {
      event.preventDefault()
      setClientErrors(errors)
      setDismissedKey(null)
      setClientNotification({
        key: "client-error",
        type: "error",
        message: "لطفاً فیلدهای الزامی را بررسی کنید.",
      })

      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus()
      })

      return
    }

    setClientErrors(null)
    setClientNotification(null)
    setDismissedKey(null)
  }

  useEffect(() => {
    if (!notification || notification.type === "info") {
      return
    }

    const timer = window.setTimeout(() => {
      setDismissedKey(notification.key)
      setClientNotification(null)

      if (notification.type === "success") {
        router.push("/admin")
      }
    }, NOTIFICATION_DURATION)

    return () => window.clearTimeout(timer)
  }, [notification, router])

  return (
    <Card className="mx-auto w-full max-w-4xl">
      <CardHeader>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">ایجاد محصول جدید</h1>
        <p className="text-sm text-muted-foreground">
          اطلاعات محصول، دسته‌بندی، تصاویر و تنظیمات سئو را وارد کنید.
        </p>
      </CardHeader>

      <CardContent>
        <form
          action={formAction}
          encType="multipart/form-data"
          onSubmit={handleSubmit}
          className="space-y-8"
        >
          {notification && (
            <FormNotification
              message={notification.message}
              type={notification.type}
            />
          )}

          {/* اطلاعات پایه */}
          <section className="space-y-6">
            <h2 className="text-lg font-bold text-foreground">اطلاعات محصول</h2>

            <FormField
              label="نام محصول"
              required
              error={fieldErrors?.name?.[0]}
            >
              <Input
                name="name"
                placeholder="مثال: آیفون 16 پرو"
                error={Boolean(fieldErrors?.name?.length)}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="برند"
                error={fieldErrors?.brand?.[0]}
              >
                <Input
                  name="brand"
                  placeholder="Apple"
                  error={Boolean(fieldErrors?.brand?.length)}
                />
              </FormField>

              <FormField
                label="وضعیت"
                error={fieldErrors?.status?.[0]}
              >
                <Select
                  name="status"
                  defaultValue="draft"
                  error={Boolean(fieldErrors?.status?.length)}
                >
                  <option value="draft">پیش‌نویس</option>
                  <option value="active">فعال</option>
                  <option value="archived">آرشیو</option>
                </Select>
              </FormField>
            </div>

            <FormField
              label="توضیحات کوتاه"
              error={fieldErrors?.shortDescription?.[0]}
            >
              <Input
                name="shortDescription"
                placeholder="خلاصه‌ای از محصول"
                error={Boolean(fieldErrors?.shortDescription?.length)}
              />
            </FormField>

            <FormField
              label="توضیحات کامل"
              error={fieldErrors?.description?.[0]}
            >
              <Textarea
                name="description"
                rows={6}
                placeholder="توضیحات کامل محصول..."
                error={Boolean(fieldErrors?.description?.length)}
              />
            </FormField>
          </section>

          {/* تصاویر */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-bold text-foreground">تصاویر محصول</h2>

            <FileDropzone
              name="images"
              multiple
              accept="image/*"
            />
          </section>

          {/* قیمت و موجودی */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-bold text-foreground">قیمت و موجودی</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                label="قیمت"
                error={fieldErrors?.price?.[0]}
              >
                <Input
                  name="price"
                  type="number"
                  placeholder="0"
                  error={Boolean(fieldErrors?.price?.length)}
                />
              </FormField>

              <FormField
                label="تخفیف (%)"
                error={fieldErrors?.discount?.[0]}
              >
                <Input
                  name="discount"
                  type="number"
                  defaultValue={0}
                  error={Boolean(fieldErrors?.discount?.length)}
                />
              </FormField>

              <FormField
                label="موجودی"
                error={fieldErrors?.stock?.[0]}
              >
                <Input
                  name="stock"
                  type="number"
                  defaultValue={0}
                  error={Boolean(fieldErrors?.stock?.length)}
                />
              </FormField>
            </div>
          </section>

          {/* دسته‌بندی و تگ */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-bold text-foreground">دسته‌بندی و تگ‌ها</h2>

            <FormField
              label="دسته‌بندی‌ها"
              error={fieldErrors?.categories?.[0]}
            >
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
{/*
            <FormField
              label="تگها"
              error={fieldErrors?.tags?.[0]}
            >
              <EditableList
                items={normalizedTags}
                onChange={handleTagsChange}
                placeholder="مثال: پرچمدار"
              />

              {normalizedTags.map((tag, index) => (
                <input
                  key={`${tag}-${index}`}
                  type="hidden"
                  name="tags"
                  value={tag}
                />
              ))}
            </FormField>*/}
          </section>

          {/* SEO */}
          <section className="space-y-6 border-t border-border pt-8">
            <h2 className="text-lg font-bold text-foreground">تنظیمات SEO</h2>

            <FormField
              label="عنوان SEO"
              error={fieldErrors?.seoTitle?.[0]}
            >
              <Input
                name="seoTitle"
                placeholder="عنوان صفحه در موتورهای جستجو"
                error={Boolean(fieldErrors?.seoTitle?.length)}
              />
            </FormField>

            <FormField
              label="توضیحات SEO"
              error={fieldErrors?.seoDescription?.[0]}
            >
              <Textarea
                name="seoDescription"
                rows={4}
                placeholder="توضیحات متا"
                error={Boolean(fieldErrors?.seoDescription?.length)}
              />
            </FormField>
          </section>

          {/* تنظیمات */}
          <section className="space-y-4 border-t border-border pt-8">
            <h2 className="text-lg font-bold text-foreground">تنظیمات</h2>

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
              disabled={
                isPending || notification?.type === "success"
              }
              loading={isPending}
            >
              {isPending ? "در حال ایجاد..." : "ایجاد محصول"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
