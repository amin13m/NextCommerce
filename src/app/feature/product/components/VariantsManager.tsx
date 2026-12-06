"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import {
  Badge,
  Button,
  Checkbox,
  FormField,
  Input,
  Select,
} from "@/components/ui"

import {
  adjustVariantStockAction,
  saveVariantAction,
  toggleVariantAction,
} from "../actions/variants"
import type { VariantMutationResult } from "../variants-service"
import { formatNumber, formatPrice } from "@/lib/format"

export interface AdminVariant {
  id: number
  productId: number
  sku: string | null
  color: string | null
  size: string | null
  price: number | null
  stock: number
  isActive: boolean
  imageUrl: string | null
  variantLabel: string | null
}

const initial: VariantMutationResult = { success: false, message: "" }

function Feedback({ state }: { state: VariantMutationResult }) {
  if (!state.message) return null

  return (
    <p
      role="status"
      className={`rounded-xl border p-3 text-xs leading-6 ${
        state.success
          ? "border-success/25 bg-success-soft text-success-strong"
          : "border-danger/25 bg-danger-soft text-danger-strong"
      }`}
    >
      {state.message}
    </p>
  )
}

function useVariantAction(
  action: (
    state: VariantMutationResult,
    formData: FormData
  ) => Promise<VariantMutationResult>
) {
  const router = useRouter()
  const [state, formAction, isPending] = useActionState(action, initial)

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return { state, formAction, isPending }
}

export function VariantCreateForm({
  productId,
  productSku,
}: {
  productId: number
  productSku: string
}) {
  const { state, formAction, isPending } = useVariantAction(saveVariantAction)

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="productId" value={productId} />

      <Feedback state={state} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="SKU" htmlFor="new-variant-sku" required>
          <Input
            id="new-variant-sku"
            name="sku"
            defaultValue={`${productSku}-`}
            dir="ltr"
            required
            maxLength={80}
          />
        </FormField>

        <FormField label="قیمت (اختیاری)" htmlFor="new-variant-price">
          <Input
            id="new-variant-price"
            name="price"
            type="number"
            min={0}
            placeholder="خالی = قیمت محصول"
          />
        </FormField>

        <FormField label="رنگ" htmlFor="new-variant-color">
          <Input id="new-variant-color" name="color" maxLength={60} />
        </FormField>

        <FormField label="سایز" htmlFor="new-variant-size">
          <Input id="new-variant-size" name="size" maxLength={60} />
        </FormField>

        <FormField label="موجودی اولیه" htmlFor="new-variant-stock">
          <Input
            id="new-variant-stock"
            name="stock"
            type="number"
            min={0}
            defaultValue={0}
          />
        </FormField>

        <FormField label="تصویر تنوع (URL)" htmlFor="new-variant-image">
          <Input
            id="new-variant-image"
            name="imageUrl"
            dir="ltr"
            placeholder="/uploads/..."
          />
        </FormField>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
        <Checkbox name="isActive" label="تنوع فعال باشد" defaultChecked />
        <Button type="submit" disabled={isPending} loading={isPending}>
          افزودن تنوع
        </Button>
      </div>
    </form>
  )
}

export function VariantCard({
  variant,
  canManageStock,
}: {
  variant: AdminVariant
  canManageStock: boolean
}) {
  const [editing, setEditing] = useState(false)
  const save = useVariantAction(saveVariantAction)
  const toggle = useVariantAction(toggleVariantAction)
  const stock = useVariantAction(adjustVariantStockAction)

  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {variant.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={variant.imageUrl}
              alt={variant.variantLabel ?? variant.sku ?? "تنوع"}
              className="h-14 w-14 rounded-xl border border-border object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-[10px] text-muted-foreground">
              بدون تصویر
            </div>
          )}

          <div>
            <p className="font-bold text-foreground">
              {variant.variantLabel ?? "تنوع پایه"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground" dir="ltr">
              {variant.sku}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <Badge variant={variant.isActive ? "success" : "warning"}>
                {variant.isActive ? "فعال" : "غیرفعال"}
              </Badge>
              <span className="rounded-lg bg-muted px-2 py-1 text-muted-foreground">
                موجودی: {formatNumber(variant.stock)} عدد
              </span>
              <span className="rounded-lg bg-muted px-2 py-1 text-muted-foreground">
                قیمت:{" "}
                {variant.price == null
                  ? "قیمت محصول"
                  : `${formatPrice(variant.price)} تومان`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing((value) => !value)}
          >
            {editing ? "بستن ویرایش" : "ویرایش"}
          </Button>

          <form
            action={toggle.formAction}
            onSubmit={(event) => {
              if (
                variant.isActive &&
                !window.confirm("این تنوع غیرفعال شود؟ از فروشگاه مخفی می‌شود.")
              ) {
                event.preventDefault()
              }
            }}
          >
            <input type="hidden" name="productId" value={variant.productId} />
            <input type="hidden" name="variantId" value={variant.id} />
            <input
              type="hidden"
              name="isActive"
              value={variant.isActive ? "false" : "true"}
            />
            <Button
              size="sm"
              type="submit"
              variant={variant.isActive ? "destructive" : "primary"}
              disabled={toggle.isPending}
              loading={toggle.isPending}
            >
              {variant.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
            </Button>
          </form>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <Feedback state={toggle.state} />
      </div>

      {editing && (
        <form action={save.formAction} className="mt-4 space-y-4 border-t border-border pt-4">
          <input type="hidden" name="productId" value={variant.productId} />
          <input type="hidden" name="variantId" value={variant.id} />

          <Feedback state={save.state} />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="SKU" htmlFor={`sku-${variant.id}`} required>
              <Input
                id={`sku-${variant.id}`}
                name="sku"
                defaultValue={variant.sku ?? ""}
                dir="ltr"
                required
              />
            </FormField>

            <FormField label="قیمت" htmlFor={`price-${variant.id}`}>
              <Input
                id={`price-${variant.id}`}
                name="price"
                type="number"
                min={0}
                defaultValue={variant.price ?? ""}
                placeholder="خالی = قیمت محصول"
              />
            </FormField>

            <FormField label="رنگ" htmlFor={`color-${variant.id}`}>
              <Input
                id={`color-${variant.id}`}
                name="color"
                defaultValue={variant.color ?? ""}
              />
            </FormField>

            <FormField label="سایز" htmlFor={`size-${variant.id}`}>
              <Input
                id={`size-${variant.id}`}
                name="size"
                defaultValue={variant.size ?? ""}
              />
            </FormField>

            <FormField label="تصویر تنوع (URL)" htmlFor={`image-${variant.id}`}>
              <Input
                id={`image-${variant.id}`}
                name="imageUrl"
                dir="ltr"
                defaultValue={variant.imageUrl ?? ""}
              />
            </FormField>

            <div className="flex items-end">
              <Checkbox
                name="isActive"
                label="تنوع فعال"
                defaultChecked={variant.isActive}
              />
            </div>
          </div>

          <Button type="submit" disabled={save.isPending} loading={save.isPending}>
            ذخیره تغییرات
          </Button>
        </form>
      )}

      {canManageStock && (
      <form
        action={stock.formAction}
        className="mt-4 space-y-3 border-t border-border pt-4"
        onSubmit={(event) => {
          const mode = new FormData(event.currentTarget).get("mode")
          if (mode === "set" && !window.confirm("موجودی به مقدار واردشده تنظیم شود؟")) {
            event.preventDefault()
          }
        }}
      >
        <input type="hidden" name="productId" value={variant.productId} />
        <input type="hidden" name="variantId" value={variant.id} />

        <Feedback state={stock.state} />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[130px_100px_1fr_auto]">
          <Select name="mode" defaultValue="increment" aria-label="نوع تغییر">
            <option value="increment">افزایش</option>
            <option value="decrement">کاهش</option>
            <option value="set">تنظیم مقدار</option>
          </Select>

          <Input
            name="quantity"
            type="number"
            min={0}
            defaultValue={1}
            aria-label="مقدار"
          />

          <Input
            name="reason"
            placeholder="دلیل تغییر موجودی"
            aria-label="دلیل"
          />

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={stock.isPending}
            loading={stock.isPending}
          >
            ثبت موجودی
          </Button>
        </div>
      </form>
      )}
    </article>
  )
}

export function VariantManager({
  productId,
  productSku,
  variants,
  canManageStock,
}: {
  productId: number
  productSku: string
  variants: AdminVariant[]
  canManageStock: boolean
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-bold text-foreground">افزودن تنوع جدید</h2>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">
          هر تنوع SKU، قیمت، رنگ، سایز، تصویر و موجودی مستقل دارد. تغییر موجودی
          در دفتر انبار ثبت می‌شود.
        </p>
        <div className="mt-4">
          <VariantCreateForm productId={productId} productSku={productSku} />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-foreground">
            تنوع‌های محصول ({variants.length.toLocaleString("fa-IR")})
          </h2>
        </div>

        {variants.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border-strong bg-card p-8 text-center text-sm text-muted-foreground">
            هنوز تنوعی برای این محصول ثبت نشده است.
          </p>
        ) : (
          variants.map((variant) => (
            <VariantCard
              key={variant.id}
              variant={variant}
              canManageStock={canManageStock}
            />
          ))
        )}
      </section>
    </div>
  )
}
