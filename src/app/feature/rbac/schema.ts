import { z } from "zod"

export const roleKeySchema = z
  .string()
  .trim()
  .min(3, "کلید نقش باید حداقل ۳ کاراکتر باشد.")
  .max(50, "کلید نقش نباید بیشتر از ۵۰ کاراکتر باشد.")
  .regex(
    /^[a-z][a-z0-9_]*$/,
    "کلید نقش فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و زیرخط باشد."
  )

export const roleFormSchema = z.object({
  key: roleKeySchema,
  name: z
    .string()
    .trim()
    .min(2, "نام نقش باید حداقل ۲ کاراکتر باشد.")
    .max(120, "نام نقش بیش از حد طولانی است."),
  description: z
    .string()
    .trim()
    .max(500, "توضیحات بیش از حد طولانی است.")
    .optional(),
  permissionIds: z
    .array(z.coerce.number().int().positive())
    .max(200)
    .default([]),
})

export type RoleFormInput = z.infer<typeof roleFormSchema>

export const staffRolesSchema = z.object({
  userId: z.coerce.number().int().positive(),
  roleIds: z
    .array(z.coerce.number().int().positive())
    .max(50)
    .default([]),
})

export type StaffRolesInput = z.infer<typeof staffRolesSchema>

export const staffStatusSchema = z.object({
  userId: z.coerce.number().int().positive(),
  isActive: z.boolean(),
})

export const staffListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "active", "inactive"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export type StaffListQueryInput = z.infer<typeof staffListQuerySchema>
