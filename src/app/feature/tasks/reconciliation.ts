import { eq, inArray } from "drizzle-orm"

import { db } from "@/db"
import { fulfillments, orders, tasks } from "@/db/schema"

import {
  ensureCourierAssignmentTaskTx,
  ensureOrderFulfillmentTaskTx,
  onFulfillmentExceptionTx,
  onFulfillmentFailedTx,
  onOrderShippedTx,
} from "./events"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Fulfillment statuses that still require warehouse preparation work. The
 * preparation task stays open until the parcel is handed to the courier (the
 * existing `order.shipped` rule closes it).
 */
const PRE_SHIPMENT_STATUSES = new Set([
  "pending_review",
  "assigned",
  "picking",
  "picked",
  "packing",
  "packed",
  "ready_for_dispatch",
  "courier_assigned",
])

/**
 * Courier assignment is only meaningful before a courier is attached. Once the
 * shipment is handed over the assignment task has already served its purpose.
 */
const COURIER_ASSIGNMENT_PENDING_STATUSES = new Set([
  "pending_review",
  "assigned",
  "picking",
  "picked",
  "packing",
  "packed",
  "ready_for_dispatch",
])

const IN_TRANSIT_STATUSES = new Set(["picked_up", "out_for_delivery"])

export type FulfillmentTaskReconciliationSummary = {
  preparationOrders: number
  preparationTasksMissing: number
  courierAssignmentTasksMissing: number
  shippedOrders: number
  deliveryTasksMissing: number
  codCollectionTasksMissing: number
  failedDeliveryOrders: number
  failedDeliveryTasksMissing: number
  exceptionOrders: number
  exceptionTasksMissing: number
  ordersWithoutFulfillment: number
  alreadyCoveredByTerminalTask: number
}

export type FulfillmentTaskReconciliationPlan = {
  preparation: Array<{ orderId: number; needsCourierAssignment: boolean }>
  shipped: Array<{ orderId: number; paymentMethod: "cod" | "online" }>
  failedDelivery: Array<{
    orderId: number
    fulfillmentId: number
    reason: string
  }>
  exception: Array<{
    orderId: number
    fulfillmentId: number
    reason: string
  }>
  preparationMissing: number[]
  courierAssignmentMissing: number[]
  deliveryMissing: number[]
  codMissing: number[]
  failedDeliveryMissing: number[]
  exceptionMissing: number[]
  summary: FulfillmentTaskReconciliationSummary
}

function buildPlanTx(tx: DbTx): FulfillmentTaskReconciliationPlan {
  const rows = tx
    .select({
      orderId: orders.id,
      orderStatus: orders.status,
      paymentMethod: orders.paymentMethod,
      fulfillmentId: fulfillments.id,
      fulfillmentStatus: fulfillments.status,
      courierId: fulfillments.courierId,
      failureReason: fulfillments.failureReason,
      exceptionNote: fulfillments.exceptionNote,
    })
    .from(orders)
    .leftJoin(fulfillments, eq(fulfillments.orderId, orders.id))
    .all()

  const preparation: FulfillmentTaskReconciliationPlan["preparation"] = []
  const shipped: FulfillmentTaskReconciliationPlan["shipped"] = []
  const failedDelivery: FulfillmentTaskReconciliationPlan["failedDelivery"] = []
  const exception: FulfillmentTaskReconciliationPlan["exception"] = []
  let ordersWithoutFulfillment = 0

  for (const row of rows) {
    const orderStatus = row.orderStatus ?? "pending"
    const isPreparingOrder =
      orderStatus === "paid" || orderStatus === "processing"

    /* Orders that never received a fulfillment record still need preparation. */
    if (!row.fulfillmentId) {
      if (isPreparingOrder) {
        ordersWithoutFulfillment += 1
        preparation.push({
          orderId: row.orderId,
          needsCourierAssignment: true,
        })
      }
      continue
    }

    const status = row.fulfillmentStatus

    if (!status) continue

    if (IN_TRANSIT_STATUSES.has(status)) {
      shipped.push({
        orderId: row.orderId,
        paymentMethod: row.paymentMethod === "online" ? "online" : "cod",
      })
      continue
    }

    if (status === "delivered" || status === "canceled") continue

    /*
     * Both failed delivery and exceptions are already past hand-over (or have
     * paused preparation) and are owned by their own follow-up task. They must
     * never resurrect the preparation task.
     */
    if (status === "failed_delivery") {
      failedDelivery.push({
        orderId: row.orderId,
        fulfillmentId: row.fulfillmentId,
        reason: row.failureReason ?? "تحویل ناموفق",
      })
      continue
    }

    if (status === "exception") {
      exception.push({
        orderId: row.orderId,
        fulfillmentId: row.fulfillmentId,
        reason: row.exceptionNote ?? row.failureReason ?? "",
      })
      continue
    }

    /*
     * `failed_delivery` and `exception` happen after hand-over; their own
     * follow-up tasks own that phase, so preparation is not resurrected.
     */
    if (!PRE_SHIPMENT_STATUSES.has(status)) continue

    preparation.push({
      orderId: row.orderId,
      needsCourierAssignment:
        status === "courier_assigned"
          ? false
          : Boolean(
              !row.courierId &&
                COURIER_ASSIGNMENT_PENDING_STATUSES.has(status)
            ),
    })
  }

  const existingKeys: string[] = []

  for (const item of preparation) {
    existingKeys.push(`order:${item.orderId}:fulfillment`)
    if (item.needsCourierAssignment) {
      existingKeys.push(`order:${item.orderId}:courier_assignment`)
    }
  }

  for (const item of shipped) {
    existingKeys.push(`order:${item.orderId}:delivery`)
    if (item.paymentMethod === "cod") {
      existingKeys.push(`order:${item.orderId}:cod_collection`)
    }
  }

  for (const item of failedDelivery) {
    existingKeys.push(`order:${item.orderId}:delivery_failure`)
  }

  for (const item of exception) {
    existingKeys.push(`order:${item.orderId}:exception`)
  }

  const existing = new Map<string, string>()

  if (existingKeys.length > 0) {
    const rowsWithKeys = tx
      .select({ dedupeKey: tasks.dedupeKey, status: tasks.status })
      .from(tasks)
      .where(inArray(tasks.dedupeKey, existingKeys))
      .all()

    for (const row of rowsWithKeys) {
      if (row.dedupeKey) existing.set(row.dedupeKey, row.status)
    }
  }

  const preparationMissing: number[] = []
  const courierAssignmentMissing: number[] = []
  const deliveryMissing: number[] = []
  const codMissing: number[] = []
  const failedDeliveryMissing: number[] = []
  const exceptionMissing: number[] = []
  let alreadyCoveredByTerminalTask = 0

  function isTerminal(status: string | undefined) {
    return status === "completed" || status === "cancelled"
  }

  for (const item of preparation) {
    const prepKey = `order:${item.orderId}:fulfillment`
    const prepStatus = existing.get(prepKey)

    if (prepStatus) {
      if (isTerminal(prepStatus)) alreadyCoveredByTerminalTask += 1
    } else {
      preparationMissing.push(item.orderId)
    }

    if (item.needsCourierAssignment) {
      const courierKey = `order:${item.orderId}:courier_assignment`
      const courierStatus = existing.get(courierKey)

      if (courierStatus) {
        if (isTerminal(courierStatus)) alreadyCoveredByTerminalTask += 1
      } else {
        courierAssignmentMissing.push(item.orderId)
      }
    }
  }

  for (const item of shipped) {
    const deliveryKey = `order:${item.orderId}:delivery`
    const deliveryStatus = existing.get(deliveryKey)

    if (deliveryStatus) {
      if (isTerminal(deliveryStatus)) alreadyCoveredByTerminalTask += 1
    } else {
      deliveryMissing.push(item.orderId)
    }

    if (item.paymentMethod === "cod") {
      const codKey = `order:${item.orderId}:cod_collection`
      const codStatus = existing.get(codKey)

      if (codStatus) {
        if (isTerminal(codStatus)) alreadyCoveredByTerminalTask += 1
      } else {
        codMissing.push(item.orderId)
      }
    }
  }

  for (const item of failedDelivery) {
    const key = `order:${item.orderId}:delivery_failure`
    const status = existing.get(key)

    if (status) {
      if (isTerminal(status)) alreadyCoveredByTerminalTask += 1
    } else {
      failedDeliveryMissing.push(item.orderId)
    }
  }

  for (const item of exception) {
    const key = `order:${item.orderId}:exception`
    const status = existing.get(key)

    if (status) {
      if (isTerminal(status)) alreadyCoveredByTerminalTask += 1
    } else {
      exceptionMissing.push(item.orderId)
    }
  }

  return {
    preparation,
    shipped,
    failedDelivery,
    exception,
    preparationMissing,
    courierAssignmentMissing,
    deliveryMissing,
    codMissing,
    failedDeliveryMissing,
    exceptionMissing,
    summary: {
      preparationOrders: preparation.length,
      preparationTasksMissing: preparationMissing.length,
      courierAssignmentTasksMissing: courierAssignmentMissing.length,
      shippedOrders: shipped.length,
      deliveryTasksMissing: deliveryMissing.length,
      codCollectionTasksMissing: codMissing.length,
      failedDeliveryOrders: failedDelivery.length,
      failedDeliveryTasksMissing: failedDeliveryMissing.length,
      exceptionOrders: exception.length,
      exceptionTasksMissing: exceptionMissing.length,
      ordersWithoutFulfillment,
      alreadyCoveredByTerminalTask,
    },
  }
}

/**
 * Read-only gap report. It never writes to the database, so it is safe to run
 * before deciding whether a backfill is needed.
 */
export function getFulfillmentTaskGaps(): FulfillmentTaskReconciliationSummary {
  return db.transaction((tx) => buildPlanTx(tx).summary)
}

/**
 * Backfill missing fulfillment tasks from the authoritative order/fulfillment
 * state.
 *
 * The reconciliation is additive and idempotent:
 * - only orders that still require an operational action get a task;
 * - completed/cancelled tasks are never reopened (the event helpers deduplicate
 *   on the stable business key, including terminal tasks);
 * - existing assignees are left untouched;
 * - preparation completion for already-shipped orders is recorded as an
 *   automatic completion by the existing `order.shipped` rule.
 */
export function reconcileFulfillmentTasks() {
  return db.transaction((tx) => {
    const before = buildPlanTx(tx)

    for (const orderId of before.preparationMissing) {
      ensureOrderFulfillmentTaskTx(tx, { orderId })
    }

    for (const orderId of before.courierAssignmentMissing) {
      ensureCourierAssignmentTaskTx(tx, { orderId })
    }

    const shippedOrderIds = new Set([
      ...before.deliveryMissing,
      ...before.codMissing,
    ])

    for (const item of before.shipped) {
      if (!shippedOrderIds.has(item.orderId)) continue

      onOrderShippedTx(tx, {
        orderId: item.orderId,
        actorId: null,
        paymentMethod: item.paymentMethod,
      })
    }

    const failedDeliveryOrderIds = new Set(before.failedDeliveryMissing)

    for (const item of before.failedDelivery) {
      if (!failedDeliveryOrderIds.has(item.orderId)) continue

      onFulfillmentFailedTx(tx, {
        fulfillmentId: item.fulfillmentId,
        orderId: item.orderId,
        reason: item.reason,
        actorId: null,
      })
    }

    const exceptionOrderIds = new Set(before.exceptionMissing)

    for (const item of before.exception) {
      if (!exceptionOrderIds.has(item.orderId)) continue

      onFulfillmentExceptionTx(tx, {
        fulfillmentId: item.fulfillmentId,
        orderId: item.orderId,
        reason: item.reason,
        actorId: null,
      })
    }

    const after = buildPlanTx(tx)

    return {
      before: before.summary,
      after: after.summary,
      created: {
        preparationTasks:
          before.summary.preparationTasksMissing -
          after.summary.preparationTasksMissing,
        courierAssignmentTasks:
          before.summary.courierAssignmentTasksMissing -
          after.summary.courierAssignmentTasksMissing,
        deliveryTasks:
          before.summary.deliveryTasksMissing -
          after.summary.deliveryTasksMissing,
        codCollectionTasks:
          before.summary.codCollectionTasksMissing -
          after.summary.codCollectionTasksMissing,
        failedDeliveryTasks:
          before.summary.failedDeliveryTasksMissing -
          after.summary.failedDeliveryTasksMissing,
        exceptionTasks:
          before.summary.exceptionTasksMissing -
          after.summary.exceptionTasksMissing,
      },
    }
  })
}
