import type { SafeUser } from "@/app/feature/auth/types"
import {
  assignFulfillmentService,
  ensureFulfillment,
} from "@/app/feature/fulfillment/service"
import {
  getPendingReceiptsForEntityRepository,
  getPendingReceiptsForVariantRepository,
} from "@/app/feature/inventory/operations-repository"
import { confirmReceipt } from "@/app/feature/inventory/operations-service"
import { getOrderForAdminCancellationRepository } from "@/app/feature/order/repository"
import { updateOrderStatusService } from "@/app/feature/order/service"
import { getLatestPaymentForOrderRepository } from "@/app/feature/payment/repository"
import { collectCodPayment, refundPayment } from "@/app/feature/payment/service"

import { canExecuteTask, getTaskCompletionPolicy } from "./policy"
import {
  getPendingTaskCompletionRepository,
  getTaskByIdRepository,
  recordTaskCompletionPendingRepository,
} from "./repository"
import { completeTaskAfterBusinessAction, getTaskDetail } from "./service"
import type { TaskActionState } from "./types"

type BusinessTask = {
  id: number
  type: string
  status: string
  relatedType: string | null
  relatedId: number | null
}

type OperationResult = {
  success: boolean
  message?: string
}

export type TaskBusinessInput = {
  orderId?: number
  paymentId?: number
  fulfillmentId?: number
  receiptId?: number
  courierId?: number
  note?: string
}

/* ==========================================================================
   ENTITY BINDING
   --------------------------------------------------------------------------
   A task is evidence for one business entity. Form fields are only a choice
   among the entities that already belong to that task, never a reference to an
   arbitrary row: without this check a task could confirm, refund or deliver an
   unrelated order/payment/receipt.
   ========================================================================== */

export const TASK_ENTITY_MESSAGES = {
  order: "سفارش ارسال‌شده با سفارش مرتبط این وظیفه مطابقت ندارد.",
  payment: "پرداخت ارسال‌شده با پرداخت مرتبط این وظیفه مطابقت ندارد.",
  fulfillment: "رکورد آماده‌سازی ارسال‌شده با رکورد مرتبط این وظیفه مطابقت ندارد.",
  receipt: "رسید انتخاب‌شده متعلق به موجودی این وظیفه نیست.",
} as const

export type EntityBinding = { ok: true } | { ok: false; message: string }

/**
 * Pure first pass of the binding check: rejects every submitted id that cannot
 * belong to the task's linked entity. Entity-scoped membership (a payment of
 * this order, a pending receipt of this product) is verified by the callers
 * below, which have the database available.
 */
export function checkTaskEntityBinding(
  task: { relatedType: string | null; relatedId: number | null },
  submitted: TaskBusinessInput
): EntityBinding {
  const { relatedType, relatedId } = task

  if (submitted.orderId !== undefined) {
    if (relatedType !== "order" || relatedId !== submitted.orderId) {
      return { ok: false, message: TASK_ENTITY_MESSAGES.order }
    }
  }

  if (submitted.paymentId !== undefined) {
    const isLinkedPayment =
      relatedType === "payment" && relatedId === submitted.paymentId
    const belongsToTaskOrder = relatedType === "order"

    if (!isLinkedPayment && !belongsToTaskOrder) {
      return { ok: false, message: TASK_ENTITY_MESSAGES.payment }
    }
  }

  if (submitted.receiptId !== undefined) {
    const isLinkedReceipt =
      relatedType === "inventory_receipt" && relatedId === submitted.receiptId
    const belongsToTaskStock =
      relatedType === "product" || relatedType === "product_variant"

    if (!isLinkedReceipt && !belongsToTaskStock) {
      return { ok: false, message: TASK_ENTITY_MESSAGES.receipt }
    }
  }

  if (submitted.fulfillmentId !== undefined) {
    if (relatedType !== "fulfillment" || relatedId !== submitted.fulfillmentId) {
      return { ok: false, message: TASK_ENTITY_MESSAGES.fulfillment }
    }
  }

  return { ok: true }
}

function linkedOrderId(task: BusinessTask): number | null {
  return task.relatedType === "order" && task.relatedId ? task.relatedId : null
}

function chooseReceipt(
  receipts: Array<{ id: number }>,
  submitted: number | undefined
): { id: number } | null | "mismatch" {
  if (submitted !== undefined) {
    return receipts.some((receipt) => receipt.id === submitted)
      ? { id: submitted }
      : "mismatch"
  }

  return receipts[0] ? { id: receipts[0].id } : null
}

/**
 * The completion rule is read from the policy table so the UI text, the
 * automatic events and this action cannot drift apart.
 */
function completionRuleFor(task: { type: string; relatedType: string | null }) {
  const policy = getTaskCompletionPolicy(task)

  if (policy.rule) return policy.rule
  if (policy.operation === "inventory_receipt") return "inventory.receipt.confirmed"

  return "business.operation_succeeded"
}

/* ==========================================================================
   COMPLETION RECOVERY
   --------------------------------------------------------------------------
   The business mutation and the task completion are two transactions. A
   committed operation must never be reported as a failure, and a retry must
   never repeat the operation's side effects (payment, refund, stock movement).
   ========================================================================== */

type CompletionInput = {
  rule: string
  note: string
  entityType: string
  entityId: number
  operation: string
}

type CompletionOutcome =
  | { completed: true }
  | { completed: false; message: string }

async function attemptCompletion(
  actor: SafeUser,
  taskId: number,
  input: CompletionInput
): Promise<boolean> {
  try {
    const result = await completeTaskAfterBusinessAction(actor, taskId, input)
    return result.success
  } catch (error) {
    /* A failed completion transaction must not be reported as a failed operation. */
    console.error("[task-business-completion]", error)
    return false
  }
}

async function finalizeTaskCompletion(
  actor: SafeUser,
  task: BusinessTask,
  input: CompletionInput
): Promise<CompletionOutcome> {
  if (await attemptCompletion(actor, task.id, input)) {
    return { completed: true }
  }

  const current = await getTaskByIdRepository(task.id)

  if (!current) {
    return {
      completed: false,
      message: "وظیفه پیدا نشد؛ تکمیل آن نیازمند بررسی دستی است.",
    }
  }

  if (current.status === "completed") return { completed: true }

  /* One retry against the fresh row; the business operation is never repeated. */
  if (await attemptCompletion(actor, task.id, input)) {
    return { completed: true }
  }

  const after = await getTaskByIdRepository(task.id)

  if (after?.status === "completed") return { completed: true }

  if (after?.status === "cancelled") {
    return {
      completed: false,
      message:
        "وظیفه هم‌زمان لغو شد؛ عملیات کسب‌وکار ثبت شده است و وظیفه نیازمند پیگیری دستی است.",
    }
  }

  recordTaskCompletionPendingRepository(task.id, actor.id, input)

  return {
    completed: false,
    message:
      "عملیات کسب‌وکار ثبت شد اما بستن وظیفه انجام نشد. اجرای مجدد همین عملیات، وظیفه را بدون تکرار عملیات می‌بندد.",
  }
}

/* ==========================================================================
   OPERATION
   ========================================================================== */

export async function runTaskBusinessOperation(
  actor: SafeUser,
  taskId: number,
  input: TaskBusinessInput
): Promise<TaskActionState> {
  const task = await getTaskDetail(actor, taskId)

  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (task.status === "completed") {
    return {
      success: true,
      message: "این وظیفه قبلاً تکمیل شده است.",
      taskId: task.id,
    }
  }

  if (task.status === "cancelled") {
    return {
      success: false,
      message: "وظیفه لغو شده است و عملیات روی آن مجاز نیست.",
    }
  }

  if (!canExecuteTask(task, actor)) {
    return {
      success: false,
      message: "برای انجام این عملیات دسترسی لازم را ندارید.",
    }
  }

  const note = input.note?.trim() ?? ""

  /*
   * Recovery path: a previous attempt already committed the operation and only
   * the bookkeeping failed. Replay the completion alone.
   */
  const pending = getPendingTaskCompletionRepository(task.id, task.type)

  if (pending) {
    const outcome = await finalizeTaskCompletion(actor, task, {
      ...pending,
      note: note || pending.note || "تکمیل وظیفه پس از عملیات موفق کسب‌وکار",
    })

    return {
      success: true,
      message: outcome.completed
        ? "عملیات کسب‌وکار قبلاً ثبت شده بود و وظیفه تکمیل شد."
        : `عملیات کسب‌وکار قبلاً ثبت شده است. ${outcome.message}`,
      taskId: task.id,
    }
  }

  const binding = checkTaskEntityBinding(task, input)

  if (!binding.ok) {
    return { success: false, message: binding.message }
  }

  let entityType = task.relatedType ?? "task"
  let entityId = task.relatedId ?? task.id
  let result: OperationResult | null = null

  try {
    switch (task.type) {
      case "order_review": {
        const orderId = linkedOrderId(task)

        if (!orderId) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        entityType = "order"
        entityId = orderId
        result = await updateOrderStatusService(
          {
            orderId,
            status: "processing",
            note: note || "تأیید سفارش از صفحه وظیفه",
          },
          actor.id
        )
        break
      }

      case "order_fulfillment": {
        const orderId = linkedOrderId(task)

        if (!orderId) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        entityType = "order"
        entityId = orderId

        const current = await getOrderForAdminCancellationRepository(orderId)

        if (!current) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        if (current.order.status === "paid") {
          const confirmed = await updateOrderStatusService(
            {
              orderId,
              status: "processing",
              note: "تأیید سفارش پیش از ارسال",
            },
            actor.id
          )

          if (!confirmed.success) {
            result = confirmed
            break
          }
        }

        result = await updateOrderStatusService(
          {
            orderId,
            status: "shipped",
            note: note || "ثبت ارسال سفارش از صفحه وظیفه",
          },
          actor.id
        )
        break
      }

      case "courier_assignment": {
        const orderId = linkedOrderId(task)
        const courierId = input.courierId ?? 0

        if (!orderId) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        if (!Number.isInteger(courierId) || courierId <= 0) {
          return { success: false, message: "انتخاب پیک الزامی است." }
        }

        const fulfillment = await ensureFulfillment(orderId, actor.id)

        if (!fulfillment) {
          return { success: false, message: "رکورد آماده‌سازی ایجاد نشد." }
        }

        entityType = "fulfillment"
        entityId = fulfillment.id
        result = await assignFulfillmentService(
          {
            fulfillmentId: fulfillment.id,
            courierId,
            note: note || "تخصیص پیک از صفحه وظیفه",
          },
          actor.id
        )
        break
      }

      case "courier_delivery":
      case "delivery_failure": {
        const orderId = linkedOrderId(task)

        if (!orderId) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        entityType = "order"
        entityId = orderId
        result = await updateOrderStatusService(
          {
            orderId,
            status: "delivered",
            note: note || "ثبت تحویل موفق از صفحه وظیفه",
          },
          actor.id
        )
        break
      }

      case "cod_collection": {
        let paymentId: number | null = null

        if (task.relatedType === "payment" && task.relatedId) {
          paymentId = task.relatedId
        } else {
          const orderId = linkedOrderId(task)

          if (!orderId) {
            return { success: false, message: "پرداخت مرتبط پیدا نشد." }
          }

          const latest = await getLatestPaymentForOrderRepository(orderId)
          paymentId = latest?.id ?? null
        }

        if (!paymentId) {
          return { success: false, message: "پرداخت مرتبط پیدا نشد." }
        }

        if (input.paymentId !== undefined && input.paymentId !== paymentId) {
          return { success: false, message: TASK_ENTITY_MESSAGES.payment }
        }

        entityType = "payment"
        entityId = paymentId
        result = await collectCodPayment(paymentId, actor.id, note)
        break
      }

      case "refund_review": {
        if (task.relatedType === "payment" && task.relatedId) {
          return {
            success: false,
            message:
              "این وظیفه بررسی مالی است؛ پس از تطبیق تراکنش، آن را با ثبت دلیل تکمیل کنید.",
          }
        }

        const orderId = linkedOrderId(task)

        if (!orderId) {
          return { success: false, message: "سفارش مرتبط پیدا نشد." }
        }

        const payment = await getLatestPaymentForOrderRepository(orderId)

        if (!payment) {
          return { success: false, message: "پرداخت مرتبط پیدا نشد." }
        }

        if (input.paymentId !== undefined && input.paymentId !== payment.id) {
          return { success: false, message: TASK_ENTITY_MESSAGES.payment }
        }

        entityType = "payment"
        entityId = payment.id
        result = await refundPayment(payment.id, actor.id)
        break
      }

      case "inventory_receive":
      case "inventory_receipt": {
        let receipts: Array<{ id: number }> = []

        if (task.relatedType === "inventory_receipt" && task.relatedId) {
          receipts = [{ id: task.relatedId }]
        } else if (task.relatedType === "product" && task.relatedId) {
          receipts = await getPendingReceiptsForEntityRepository({
            productId: task.relatedId,
            variantId: null,
          })
        } else if (task.relatedType === "product_variant" && task.relatedId) {
          receipts = await getPendingReceiptsForVariantRepository(task.relatedId)
        }

        const chosen = chooseReceipt(receipts, input.receiptId)

        if (chosen === "mismatch") {
          return { success: false, message: TASK_ENTITY_MESSAGES.receipt }
        }

        if (!chosen) {
          return {
            success: false,
            message:
              "رسید در انتظار تأییدی برای این موجودی پیدا نشد. ابتدا رسید کالا را ثبت کنید یا وظیفه را با دلیل تطبیق موجودی ببندید.",
          }
        }

        entityType = "inventory_receipt"
        entityId = chosen.id
        result = await confirmReceipt(chosen.id, actor.id)
        break
      }

      default:
        return {
          success: false,
          message:
            "این نوع وظیفه عملیات خودکار ندارد. آن را با ثبت دلیل تکمیل کنید.",
        }
    }
  } catch (error) {
    console.error("[runTaskBusinessOperation]", error)
    return {
      success: false,
      message: "عملیات کسب‌وکار انجام نشد؛ وظیفه تکمیل نشد.",
    }
  }

  if (!result || !result.success) {
    return {
      success: false,
      message:
        result?.message ?? "عملیات کسب‌وکار انجام نشد؛ وظیفه تکمیل نشد.",
    }
  }

  const operationMessage = result.message ?? "عملیات کسب‌وکار انجام شد."

  const outcome = await finalizeTaskCompletion(actor, task, {
    rule: completionRuleFor(task),
    note: note || operationMessage,
    entityType,
    entityId,
    operation: task.type,
  })

  return {
    success: true,
    message: outcome.completed
      ? `${operationMessage} وظیفه تکمیل شد.`
      : `${operationMessage} ${outcome.message}`,
    taskId: task.id,
  }
}
