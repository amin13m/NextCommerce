import { z } from "zod"

export const warehouseInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, "نام انبار حداقل ۲ نویسه است.").max(120),
  code: z
    .string()
    .trim()
    .min(2, "کد انبار حداقل ۲ نویسه است.")
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "کد انبار فقط شامل حروف انگلیسی، عدد، - و _ است."),
  city: z.string().trim().max(120).optional(),
  address: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(40).optional(),
  isActive: z.coerce.boolean().optional(),
  isDefault: z.coerce.boolean().optional(),
})

export const receiptInputSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  productId: z.coerce.number().int().positive(),
  variantId: z
    .preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional()
    )
    .optional(),
  quantity: z.coerce
    .number()
    .int()
    .min(1, "تعداد رسید باید حداقل ۱ باشد.")
    .max(1_000_000),
  reference: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
})

export const countInputSchema = z.object({
  warehouseId: z.coerce.number().int().positive(),
  note: z.string().trim().max(500).optional(),
  confirm: z.coerce.boolean().optional(),
  productIds: z.array(z.coerce.number().int().positive()).min(1),
  variantIds: z.array(z.coerce.number().int().positive().nullable()),
  countedStocks: z.array(z.coerce.number().int().min(0).max(1_000_000)),
  discrepancyReasons: z.array(z.string().trim().max(300)),
})

export const countItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z
    .preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional()
    )
    .optional(),
  countedStock: z.coerce.number().int().min(0).max(1_000_000),
  discrepancyReason: z.string().trim().max(300).optional(),
})
