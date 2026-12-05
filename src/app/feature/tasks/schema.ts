import { z } from "zod"

import { TASK_STATUSES } from "./types"

export const taskListQuerySchema = z.object({
  status: z
    .enum(["all", "open", ...TASK_STATUSES])
    .optional(),
  type: z.string().trim().max(60).optional(),
  priority: z
    .enum(["all", "low", "normal", "high", "urgent"])
    .optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const taskStatusUpdateSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  status: z.enum(TASK_STATUSES),
  note: z.string().trim().max(2000).optional(),
})

export const taskAssignSchema = z
  .object({
    taskId: z.coerce.number().int().positive(),
    assignedUserId: z
      .union([z.coerce.number().int().positive(), z.literal("")])
      .optional(),
    assignedRoleId: z
      .union([z.coerce.number().int().positive(), z.literal("")])
      .optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .refine(
    (value) =>
      Number(value.assignedUserId) > 0 ||
      Number(value.assignedRoleId) > 0,
    { message: "حداقل یک مسئول (کاربر یا نقش) باید انتخاب شود." }
  )

export const taskNoteSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  note: z.string().trim().min(1).max(2000),
})

export type TaskStatusUpdateInput = z.infer<typeof taskStatusUpdateSchema>
export type TaskAssignInput = z.infer<typeof taskAssignSchema>
export type TaskNoteInput = z.infer<typeof taskNoteSchema>
