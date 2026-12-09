import { z } from "zod"

const dateInput = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((value) => {
    if (value === null || value === undefined || value === "") return null
    const date = value instanceof Date ? value : new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  })

export const couponInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  code: z
    .string()
    .trim()
    .min(2, "کد تخفیف حداقل ۲ کاراکتر است.")
    .max(40, "کد تخفیف بیش از حد طولانی است.")
    .regex(/^[A-Za-z0-9_-]+$/, "کد تخفیف فقط شامل حروف انگلیسی، عدد، خط تیره و زیرخط است."),
  description: z.string().trim().max(300).optional().nullable(),
  percent: z.coerce.number().int().min(0).max(100).default(0),
  fixedAmount: z.coerce.number().int().min(0).default(0),
  maxDiscountAmount: z
    .union([z.coerce.number().int().positive(), z.null()])
    .optional()
    .transform((value) => (value === undefined ? null : value)),
  minOrderAmount: z.coerce.number().int().min(0).default(0),
  maxUsage: z
    .union([z.coerce.number().int().positive(), z.null()])
    .optional()
    .transform((value) => (value === undefined ? null : value)),
  perUserLimit: z.coerce.number().int().min(1).max(1000).default(1),
  isActive: z.boolean().optional().default(true),
  startsAt: dateInput,
  expiresAt: dateInput,
})
  .refine((data) => data.percent > 0 || data.fixedAmount > 0, {
    message: "مقدار تخفیف را وارد کنید.",
    path: ["percent"],
  })

export const couponListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "active", "inactive", "expired"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const couponCodeSchema = z
  .string()
  .trim()
  .min(1, "کد تخفیف را وارد کنید.")
  .max(40)
  .transform((value) => value.toUpperCase())
