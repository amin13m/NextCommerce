import { eq } from "drizzle-orm"

import { db } from "@/db"
import { orders } from "@/db/schema"

import { insertNotificationTx } from "./repository"
import type {
  NotificationInput,
  NotificationPriority,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

type CustomerNotificationInput = Omit<
  NotificationInput,
  "userId" | "roleId" | "audience"
> & {
  userId: number
}

/**
 * Single write path for customer notifications. Every row has one explicit
 * recipient and the customer audience, so it can never surface in the staff
 * notification stream.
 */
export function insertCustomerNotificationTx(
  tx: DbTx,
  input: CustomerNotificationInput
): number | null {
  return insertNotificationTx(tx, {
    ...input,
    userId: input.userId,
    roleId: null,
    audience: "customer",
  })
}

export interface OrderCustomerEvent {
  orderId: number
  type: string
  title: string
  body: string
  dedupeKey: string
  priority?: NotificationPriority
  href?: string
}

/**
 * Resolves the order owner inside the caller's transaction and writes one
 * customer notification. Missing orders are a no-op so retries stay safe.
 */
export function notifyOrderCustomerTx(
  tx: DbTx,
  input: OrderCustomerEvent
): number | null {
  const row = tx
    .select({ userId: orders.userId })
    .from(orders)
    .where(eq(orders.id, input.orderId))
    .get()

  if (!row) return null

  return insertCustomerNotificationTx(tx, {
    userId: row.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    priority: input.priority ?? "normal",
    href: input.href ?? `/orders/${input.orderId}`,
    entityType: "order",
    entityId: input.orderId,
    dedupeKey: input.dedupeKey,
  })
}
