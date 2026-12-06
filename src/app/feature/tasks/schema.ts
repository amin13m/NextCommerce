import { z } from "zod"

import { TASK_STATUSES } from "./types"

export const taskListQuerySchema = z.object({
  status: z
    .enum(["all", "open", ...TASK_STATUSES])
    .default("open"),
  type: z.string().trim().max(60).optional(),
  types: z.string().trim().max(400).optional(),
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

/**
 * Both ids may be empty when the actor is releasing another user's assignment
 * with tasks.unassign; the service enforces who is actually allowed to do so.
 */
export const taskAssignSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  assignedUserId: z
    .union([z.coerce.number().int().positive(), z.literal("")])
    .optional(),
  assignedRoleId: z
    .union([z.coerce.number().int().positive(), z.literal("")])
    .optional(),
  note: z.string().trim().max(2000).optional(),
})

export const taskClaimSchema = z.object({
  taskId: z.coerce.number().int().positive(),
})

export const taskReleaseSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  note: z.string().trim().max(2000).optional(),
})

export const taskReopenSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  note: z.string().trim().min(1, "ثبت دلیل بازگشایی الزامی است.").max(2000),
})

export const taskNoteSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  note: z.string().trim().min(1).max(2000),
})

export const taskBusinessActionSchema = z.object({
  taskId: z.coerce.number().int().positive(),
  orderId: z.coerce.number().int().positive().optional(),
  paymentId: z.coerce.number().int().positive().optional(),
  fulfillmentId: z.coerce.number().int().positive().optional(),
  receiptId: z.coerce.number().int().positive().optional(),
  courierId: z.coerce.number().int().positive().optional(),
  note: z.string().trim().max(2000).optional(),
})

export type TaskStatusUpdateInput = z.infer<typeof taskStatusUpdateSchema>
export type TaskAssignInput = z.infer<typeof taskAssignSchema>
export type TaskNoteInput = z.infer<typeof taskNoteSchema>
