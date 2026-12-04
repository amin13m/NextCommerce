import { z } from "zod"

export const auditLogQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  action: z.string().trim().max(80).optional(),
  entity: z.string().trim().max(80).optional(),
  from: z.string().trim().max(30).optional(),
  to: z.string().trim().max(30).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const auditCleanupSchema = z.object({
  cutoff: z
    .string()
    .trim()
    .min(1, "تاریخ برش را وارد کنید.")
    .refine(
      (value) => !Number.isNaN(new Date(value).getTime()),
      "تاریخ برش معتبر نیست."
    ),
  note: z.string().trim().max(500).optional(),
  confirm: z.literal("DELETE", {
    message: "برای تأیید پاک‌سازی عبارت DELETE را وارد کنید.",
  }),
})

export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>
export type AuditCleanupInput = z.infer<typeof auditCleanupSchema>
