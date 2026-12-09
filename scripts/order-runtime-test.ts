import Database from "better-sqlite3"

import { placeOrder } from "@/app/feature/order/customer-service"
import {
  confirmCustomerOrderReceipt,
  getCustomerOrderDetail,
} from "@/app/feature/order/customer-service"
import {
  getAdminOrderDetail,
  updateOrderStatusService,
} from "@/app/feature/order/service"
import {
  collectCodPayment,
} from "@/app/feature/payment/service"
import {
  cleanupAuditLogs,
  getAuditLogs,
} from "@/app/feature/audit/service"
import { getCodProfileRequirements } from "@/app/feature/profile/service"

const raw = new Database("sqlite.test.db")
raw.pragma("foreign_keys = on")

const USER_ID = 34
const ADMIN_ID = 1
const ADDRESS_ID = 67
const PRODUCT_ID = 2

let failures = 0

function check(name: string, condition: boolean, extra?: unknown) {
  if (condition) {
    console.log(`PASS ${name}`)
  } else {
    failures += 1
    console.error(`FAIL ${name}`, extra ?? "")
  }
}

function one<T>(query: string, ...params: unknown[]): T {
  return raw.prepare(query).get(...params) as T
}

function count(query: string, ...params: unknown[]): number {
  return Number(one<{ c: number }>(query, ...params).c)
}

function resetCart() {
  raw.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(USER_ID)
  raw
    .prepare(
      "INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)"
    )
    .run(USER_ID, PRODUCT_ID, 2)
}

async function main() {
  raw.prepare("UPDATE users SET phone = NULL WHERE id = ?").run(USER_ID)

  const requirements = await getCodProfileRequirements(USER_ID, ADDRESS_ID)
  check("COD profile rejects missing phone", !requirements.complete, requirements)
  check(
    "COD missing list contains phone",
    requirements.missing.some((item) => item.includes("موبایل")),
    requirements.missing
  )

  resetCart()
  const blocked = await placeOrder(USER_ID, {
    addressId: ADDRESS_ID,
    paymentMethod: "cod",
  })
  check("COD checkout blocked for incomplete profile", !blocked.success)
  check(
    "COD checkout redirects to profile",
    !blocked.success &&
      typeof blocked.redirectTo === "string" &&
      blocked.redirectTo.startsWith("/profile?next="),
    blocked
  )
  check(
    "COD checkout leaves cart intact",
    count("SELECT COUNT(*) c FROM cart_items WHERE cart_id = ?", USER_ID) === 1
  )

  raw
    .prepare("UPDATE users SET phone = ? WHERE id = ?")
    .run("09121234567", USER_ID)

  const stockBefore = Number(
    one<{ stock: number }>("SELECT stock FROM products WHERE id = ?", PRODUCT_ID)
      .stock
  )

  resetCart()
  const placed = await placeOrder(USER_ID, {
    addressId: ADDRESS_ID,
    paymentMethod: "cod",
  })
  check("COD order placed for complete profile", placed.success, placed)

  if (!placed.success) {
    throw new Error("Cannot continue without COD order")
  }

  const orderId = placed.orderId

  const row = raw
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(orderId) as Record<string, unknown>
  const payment = raw
    .prepare("SELECT * FROM payments WHERE order_id = ?")
    .get(orderId) as Record<string, unknown>

  check("COD order starts pending", row.status === "pending", row.status)
  check("COD payment starts pending", payment.status === "pending", payment)
  check("COD gateway persisted", payment.gateway === "cod", payment.gateway)
  check(
    "Stock reserved at creation",
    Number(
      one<{ stock: number }>(
        "SELECT stock FROM products WHERE id = ?",
        PRODUCT_ID
      ).stock
    ) === stockBefore - 2
  )

  resetCart()
  const onlineBlocked = await placeOrder(USER_ID, {
    addressId: ADDRESS_ID,
    paymentMethod: "online",
  })
  check("Online order unaffected by COD profile rules", onlineBlocked.success)
  if (onlineBlocked.success) {
    const onlineOrderId = onlineBlocked.orderId
    const rejectProcessing = await updateOrderStatusService(
      { orderId: onlineOrderId, status: "processing" },
      ADMIN_ID
    )
    check(
      "Online pending order cannot be processed before payment",
      !rejectProcessing.success,
      rejectProcessing
    )
    const cancelOnline = await updateOrderStatusService(
      { orderId: onlineOrderId, status: "canceled" },
      ADMIN_ID
    )
    check("Admin can cancel unpaid online order", cancelOnline.success, cancelOnline)
    const onlinePayment = raw
      .prepare("SELECT status FROM payments WHERE order_id = ?")
      .get(onlineOrderId) as { status: string }
    check(
      "Unpaid online payment closed as canceled",
      onlinePayment.status === "canceled",
      onlinePayment
    )
  }

  let result = await updateOrderStatusService(
    { orderId, status: "processing", note: "تأیید سفارش COD" },
    ADMIN_ID
  )
  check("COD pending -> processing", result.success, result)

  const collectTooEarly = await collectCodPayment(
    Number(payment.id),
    ADMIN_ID
  )
  check("COD collection blocked before shipment", !collectTooEarly.success)

  result = await updateOrderStatusService(
    { orderId, status: "shipped" },
    ADMIN_ID
  )
  check("COD processing -> shipped", result.success, result)

  const paymentAfterShip = raw
    .prepare("SELECT status, collected_at FROM payments WHERE order_id = ?")
    .get(orderId) as { status: string; collected_at: number | null }
  check(
    "Shipping never marks COD payment paid",
    paymentAfterShip.status === "pending" && !paymentAfterShip.collected_at,
    paymentAfterShip
  )

  result = await updateOrderStatusService(
    { orderId, status: "delivered" },
    ADMIN_ID
  )
  check("COD shipped -> delivered", result.success, result)

  const deliveredPayment = raw
    .prepare("SELECT status, collected_at FROM payments WHERE order_id = ?")
    .get(orderId) as { status: string; collected_at: number | null }
  check(
    "Delivery does not collect COD payment",
    deliveredPayment.status === "pending" && !deliveredPayment.collected_at,
    deliveredPayment
  )

  const detail = await getAdminOrderDetail(orderId)
  check("Admin detail exposes COD payment", !!detail?.codPayment, detail?.codPayment)
  check(
    "Admin detail exposes receipt state",
    detail?.customerConfirmedAt === null,
    detail?.customerConfirmedAt
  )
  check(
    "Admin detail timeline includes delivery",
    !!detail?.statusHistory.some((entry) => entry.toStatus === "delivered"),
    detail?.statusHistory
  )

  const collect = await collectCodPayment(Number(payment.id), ADMIN_ID, "تست")
  check("COD collection succeeds after delivery", collect.success, collect)
  const collectAgain = await collectCodPayment(Number(payment.id), ADMIN_ID)
  check("COD collection is idempotent", collectAgain.success, collectAgain)

  const collected = raw
    .prepare(
      "SELECT status, collected_at, collected_by FROM payments WHERE order_id = ?"
    )
    .get(orderId) as {
    status: string
    collected_at: number | null
    collected_by: number | null
  }
  check(
    "COD payment stored as collected",
    collected.status === "success" &&
      !!collected.collected_at &&
      collected.collected_by === ADMIN_ID,
    collected
  )
  check(
    "COD collection event recorded",
    count(
      "SELECT COUNT(*) c FROM payment_events WHERE payment_id = ? AND type = 'COD_COLLECTED'",
      payment.id
    ) === 1
  )
  check(
    "COD collection audited with metadata",
    count(
      "SELECT COUNT(*) c FROM admin_logs WHERE action = 'COD_PAYMENT_COLLECTED' AND entity_id = ? AND metadata IS NOT NULL",
      payment.id
    ) === 1
  )

  const confirmed = await confirmCustomerOrderReceipt(USER_ID, orderId)
  check("Customer receipt confirmation succeeds", confirmed.success, confirmed)
  const confirmedAgain = await confirmCustomerOrderReceipt(USER_ID, orderId)
  check("Customer confirmation is idempotent", !confirmedAgain.success)

  const confirmRow = raw
    .prepare(
      "SELECT customer_confirmed_at, customer_confirmed_by FROM orders WHERE id = ?"
    )
    .get(orderId) as {
    customer_confirmed_at: number | null
    customer_confirmed_by: number | null
  }
  check(
    "Confirmation stores timestamp and customer id",
    !!confirmRow.customer_confirmed_at && confirmRow.customer_confirmed_by === USER_ID,
    confirmRow
  )
  check(
    "Confirmation creates a separate timeline event",
    count(
      "SELECT COUNT(*) c FROM order_status_history WHERE order_id = ? AND event_type = 'customer_confirmation'",
      orderId
    ) === 1
  )

  const customerDetail = await getCustomerOrderDetail(USER_ID, orderId)
  check(
    "Customer detail shows COD collected and confirmed",
    !!customerDetail?.paymentCollectedAt &&
      !!customerDetail?.customerConfirmedAt &&
      customerDetail?.canConfirmReceipt === false,
    customerDetail
  )

  // A separate order proves COD becomes collectible once shipped, without
  // relying on the delivery-only flow above.
  resetCart()
  const shippedOrder = await placeOrder(USER_ID, {
    addressId: ADDRESS_ID,
    paymentMethod: "cod",
  })

  if (shippedOrder.success) {
    await updateOrderStatusService(
      { orderId: shippedOrder.orderId, status: "processing" },
      ADMIN_ID
    )
    await updateOrderStatusService(
      { orderId: shippedOrder.orderId, status: "shipped" },
      ADMIN_ID
    )
    const shippedPayment = one<{ id: number }>(
      "SELECT id FROM payments WHERE order_id = ?",
      shippedOrder.orderId
    )
    const collectShipped = await collectCodPayment(
      shippedPayment.id,
      ADMIN_ID
    )
    check(
      "COD collection allowed after shipment",
      collectShipped.success,
      collectShipped
    )
  } else {
    check("Second COD order for shipped collection test", false, shippedOrder)
  }

  const foreignUser = 24
  const foreignConfirm = await confirmCustomerOrderReceipt(foreignUser, orderId)
  check("Non-owner cannot confirm receipt", !foreignConfirm.success)

  resetCart()
  const secondUserOrder = await placeOrder(USER_ID, {
    addressId: ADDRESS_ID,
    paymentMethod: "cod",
  })

  if (secondUserOrder.success) {
    const beforeCancelStock = Number(
      one<{ stock: number }>(
        "SELECT stock FROM products WHERE id = ?",
        PRODUCT_ID
      ).stock
    )
    const cancel = await updateOrderStatusService(
      { orderId: secondUserOrder.orderId, status: "canceled", note: "تست لغو" },
      ADMIN_ID
    )
    check("Admin cancellation succeeds", cancel.success, cancel)
    const afterCancelStock = Number(
      one<{ stock: number }>(
        "SELECT stock FROM products WHERE id = ?",
        PRODUCT_ID
      ).stock
    )
    check(
      "Admin cancellation restores stock exactly once",
      afterCancelStock === beforeCancelStock + 2,
      { beforeCancelStock, afterCancelStock }
    )
    check(
      "Admin cancellation audited",
      count(
        "SELECT COUNT(*) c FROM admin_logs WHERE action = 'ORDER_CANCELED' AND entity_id = ? AND metadata IS NOT NULL",
        secondUserOrder.orderId
      ) === 1
    )
    const history = raw
      .prepare(
        "SELECT event_type, changed_by FROM order_status_history WHERE order_id = ? ORDER BY id DESC LIMIT 1"
      )
      .get(secondUserOrder.orderId) as {
      event_type: string
      changed_by: number
    }
    check(
      "Cancellation history records admin actor",
      history.event_type === "status_change" && history.changed_by === ADMIN_ID,
      history
    )
  } else {
    check("Second COD order for cancellation test", false, secondUserOrder)
  }

  const invalid = await updateOrderStatusService(
    { orderId, status: "processing" },
    ADMIN_ID
  )
  check("Terminal delivered order rejects invalid transition", !invalid.success)

  const now = Date.now()
  const oldMs = now - 10 * 24 * 60 * 60 * 1000
  raw
    .prepare(
      "INSERT INTO admin_logs (admin_id, action, entity, entity_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(ADMIN_ID, "TEST_OLD_LOG", "order", 1, "old", Math.floor(oldMs / 1000))

  const future = await cleanupAuditLogs(
    {
      cutoff: new Date(now + 60_000).toISOString(),
      confirm: "DELETE",
    },
    ADMIN_ID
  )
  check("Cleanup rejects future cutoff", !future.success, future)

  const cleanup = await cleanupAuditLogs(
    {
      cutoff: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(),
      note: "test cleanup",
      confirm: "DELETE",
    },
    ADMIN_ID
  )
  check("Cleanup deletes old records", cleanup.success, cleanup)
  check(
    "Cleanup reports deleted count",
    typeof cleanup.deletedCount === "number" && cleanup.deletedCount >= 1,
    cleanup
  )
  check(
    "Cleanup evidence row persisted",
    count("SELECT COUNT(*) c FROM admin_log_cleanups") >= 1
  )
  check(
    "Cleanup audit entry persisted",
    count("SELECT COUNT(*) c FROM admin_logs WHERE action = 'AUDIT_LOGS_CLEANED'") >=
      1
  )
  check(
    "Old test record removed",
    count("SELECT COUNT(*) c FROM admin_logs WHERE action = 'TEST_OLD_LOG'") === 0
  )

  const search = await getAuditLogs({ search: "COD_PAYMENT_COLLECTED" })
  check("Audit search finds COD collection", search.total >= 1, search.total)

  console.log(
    failures === 0
      ? "\nALL RUNTIME CHECKS PASSED"
      : `\n${failures} RUNTIME CHECKS FAILED`
  )

  process.exitCode = failures === 0 ? 0 : 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
