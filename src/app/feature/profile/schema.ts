import { z } from "zod"

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "نام باید حداقل ۳ نویسه باشد.")
    .max(60, "نام نمی‌تواند بیشتر از ۶۰ نویسه باشد."),

  email: z
    .email("ایمیل معتبر نیست.")
    .max(100, "ایمیل بیش از حد طولانی است.")
    .trim()
    .toLowerCase(),

  phone: z
    .string()
    .trim()
    .max(20, "شماره تماس معتبر نیست.")
    .refine(
      (value) =>
        value === "" || /^(\+98|0)?9\d{9}$/.test(value.replace(/[\s-]/g, "")),
      "شماره موبایل معتبر نیست."
    )
    .optional(),
})

export const addressSchema = z.object({
  city: z
    .string()
    .trim()
    .min(2, "نام شهر را وارد کنید.")
    .max(80, "نام شهر بیش از حد طولانی است."),

  street: z
    .string()
    .trim()
    .min(5, "نشانی باید حداقل ۵ نویسه باشد.")
    .max(250, "نشانی بیش از حد طولانی است."),

  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{10}|\d{5}-\d{5})$/, "کد پستی باید ۱۰ رقم باشد."),

  isDefault: z.coerce.boolean().optional().default(false),
})

export const addressIdSchema = z.coerce.number().int().positive()
