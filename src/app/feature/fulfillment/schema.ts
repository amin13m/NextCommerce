import { z } from "zod"

import { FULFILLMENT_STATUSES } from "./types"

export const fulfillmentListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", "open", ...FULFILLMENT_STATUSES]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const assignFulfillmentSchema = z.object({
  fulfillmentId: z.coerce.number().int().positive(),
  warehouseId: z.coerce.number().int().positive().optional(),
  assignedUserId: z.coerce.number().int().positive().optional(),
  courierId: z.coerce.number().int().positive().optional(),
  courierName: z.string().trim().max(120).optional(),
  courierPhone: z.string().trim().max(40).optional(),
  trackingCode: z.string().trim().max(120).optional(),
  note: z.string().trim().max(500).optional(),
})

export const transitionFulfillmentSchema = z.object({
  fulfillmentId: z.coerce.number().int().positive(),
  status: z.enum(FULFILLMENT_STATUSES),
  note: z.string().trim().max(1000).optional(),
  failureReason: z.string().trim().max(500).optional(),
  exceptionNote: z.string().trim().max(1000).optional(),
  proofOfDelivery: z.string().trim().max(1000).optional(),
  trackingCode: z.string().trim().max(120).optional(),
})

export const courierTransitionSchema = z.object({
  fulfillmentId: z.coerce.number().int().positive(),
  status: z.enum(FULFILLMENT_STATUSES),
  note: z.string().trim().max(1000).optional(),
  failureReason: z.string().trim().max(500).optional(),
  proofOfDelivery: z.string().trim().max(1000).optional(),
})
