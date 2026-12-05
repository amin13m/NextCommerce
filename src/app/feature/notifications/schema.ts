import { z } from "zod"

export const notificationQuerySchema = z.object({
  status: z.enum(["all", "unread", "read"]).optional(),
  type: z.string().trim().max(60).optional(),
  priority: z
    .enum(["all", "low", "normal", "high", "urgent"])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const notificationIdSchema = z.object({
  notificationId: z.coerce.number().int().positive(),
})
