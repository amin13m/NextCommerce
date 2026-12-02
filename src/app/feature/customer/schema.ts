import { z } from "zod"

export const customerListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "active", "inactive"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const customerStatusSchema = z.object({
  id: z.coerce.number().int().positive(),
  isActive: z.boolean(),
})

export type CustomerStatusInput = z.infer<typeof customerStatusSchema>
