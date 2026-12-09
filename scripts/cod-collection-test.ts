import Database from "better-sqlite3"

import { getAdminOrderDetail } from "@/app/feature/order/service"
import { collectCodPayment } from "@/app/feature/payment/service"

const raw = new Database("sqlite.test.db")
raw.pragma("foreign_keys = on")

const USER_ID = 34
const ADMIN_ID = 1
const ADDRESS_ID = 67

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

function insertOrder(
  paymentMethod: "cod" | "online",
  status: string,
  total: number
): number {
  const result = raw
    .prepare(
      `INSERT INTO orders (user_id, address_id, total, payment_method, status, stock_reserved, created_at)
       VALUES (?, ?, ?, ?, ?, 0, unixepoch())`
    )
    .run(USER_ID, ADDRESS_ID, total, paymentMethod, status)

  return Number(result.lastInsertRowid)
}

function insertPayment(
  orderId: number,
  amount: number,
  gateway: string,
  status: string
): number {
  const result = raw
    .prepare(
      `INSERT INTO payments (order_id, amount, gateway, status, created_at)
       VALUES (?, ?, ?, ?, unixepoch())`
    )
    .run(orderId, amount, gateway, status)

  return Number(result.lastInsertRowid)
}

const createdOrderIds: number[] = []
const createdPaymentIds: number[] = []

async function main() {
  /* 0. Migration left no COD order with a non-COD payment gateway. */
  check(
    "No COD order has a non-COD payment gateway",
    count(
      `SELECT COUNT(*) as c
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE o.payment_method = 'cod' AND p.gateway <> 'cod'`
    ) === 0
  )

  /*
   * 1. Regression: the newest payment row is not the COD payment.
   * Before the fix the admin page used payments[0] and sent this mock payment
   * to the COD action, producing "this payment does not belong to COD".
   */
  const mixedOrderId = insertOrder("cod", "shipped", 100_000)
  createdOrderIds.push(mixedOrderId)

  const codPaymentId = insertPayment(
    mixedOrderId,
    100_000,
    "cod",
    "pending"
  )
  const newerMockPaymentId = insertPayment(
    mixedOrderId,
    100_000,
    "mock",
    "success"
  )
  createdPaymentIds.push(codPaymentId, newerMockPaymentId)

  const detail = await getAdminOrderDetail(mixedOrderId)

  check(
    "Admin detail selects the genuine COD payment, not the newest payment",
    detail?.codPayment?.id === codPaymentId,
    detail?.codPayment
  )
  check(
    "Admin detail payment status reflects the COD payment",
    detail?.paymentStatus === "pending",
    detail?.paymentStatus
  )

  /* 2. COD collection after shipment succeeds. */
  const collectedAtBefore = one<{ collected_at: number | null }>(
    "SELECT collected_at FROM payments WHERE id = ?",
    codPaymentId
  ).collected_at

  const first = await collectCodPayment(codPaymentId, ADMIN_ID, "test collection")

  check("COD collection after shipment succeeds", first.success === true, first)

  const collected = one<{
    status: string
    collected_at: number | null
    collected_by: number | null
  }>(
    "SELECT status, collected_at, collected_by FROM payments WHERE id = ?",
    codPaymentId
  )

  check("COD payment status becomes success", collected.status === "success")
  check(
    "COD collection stores timestamp",
    collected.collected_at !== null &&
      collected.collected_at !== collectedAtBefore
  )
  check(
    "COD collection stores the admin id",
    collected.collected_by === ADMIN_ID,
    collected.collected_by
  )
  check(
    "COD collection writes one payment event",
    count(
      "SELECT COUNT(*) as c FROM payment_events WHERE payment_id = ? AND type = 'COD_COLLECTED'",
      codPaymentId
    ) === 1
  )
  check(
    "COD collection writes one audit log",
    count(
      "SELECT COUNT(*) as c FROM admin_logs WHERE action = 'COD_PAYMENT_COLLECTED' AND entity = 'payment' AND entity_id = ?",
      codPaymentId
    ) === 1
  )

  /* 3. Duplicate collection is idempotent. */
  const firstCollectedAt = collected.collected_at

  const second = await collectCodPayment(codPaymentId, ADMIN_ID)

  check("Duplicate COD collection reports success", second.success === true)
  check(
    "Duplicate COD collection is marked as duplicate",
    second.success === true &&
      (second as { duplicate?: boolean }).duplicate === true,
    second
  )

  const afterDuplicate = one<{
    status: string
    collected_at: number | null
    collected_by: number | null
  }>(
    "SELECT status, collected_at, collected_by FROM payments WHERE id = ?",
    codPaymentId
  )

  check(
    "Duplicate COD collection does not change timestamp",
    afterDuplicate.collected_at === firstCollectedAt
  )
  check(
    "Duplicate COD collection does not write another event",
    count(
      "SELECT COUNT(*) as c FROM payment_events WHERE payment_id = ? AND type = 'COD_COLLECTED'",
      codPaymentId
    ) === 1
  )
  check(
    "Duplicate COD collection does not write another audit log",
    count(
      "SELECT COUNT(*) as c FROM admin_logs WHERE action = 'COD_PAYMENT_COLLECTED' AND entity = 'payment' AND entity_id = ?",
      codPaymentId
    ) === 1
  )

  /* 4. COD collection before shipment is rejected. */
  const earlyOrderId = insertOrder("cod", "processing", 50_000)
  createdOrderIds.push(earlyOrderId)
  const earlyPaymentId = insertPayment(
    earlyOrderId,
    50_000,
    "cod",
    "pending"
  )
  createdPaymentIds.push(earlyPaymentId)

  const early = await collectCodPayment(earlyPaymentId, ADMIN_ID)

  check("COD collection before shipment is rejected", early.success === false, early)

  const earlyPayment = one<{
    status: string
    collected_at: number | null
    collected_by: number | null
  }>(
    "SELECT status, collected_at, collected_by FROM payments WHERE id = ?",
    earlyPaymentId
  )

  check(
    "Rejected early collection leaves payment pending",
    earlyPayment.status === "pending" &&
      earlyPayment.collected_at === null &&
      earlyPayment.collected_by === null,
    earlyPayment
  )
  check(
    "Rejected early collection writes no event",
    count(
      "SELECT COUNT(*) as c FROM payment_events WHERE payment_id = ?",
      earlyPaymentId
    ) === 0
  )
  check(
    "Rejected early collection writes no audit log",
    count(
      "SELECT COUNT(*) as c FROM admin_logs WHERE entity = 'payment' AND entity_id = ?",
      earlyPaymentId
    ) === 0
  )

  /* 5. An online payment cannot be collected through the COD action. */
  const onlineOrderId = insertOrder("online", "delivered", 70_000)
  createdOrderIds.push(onlineOrderId)
  const onlinePaymentId = insertPayment(
    onlineOrderId,
    70_000,
    "mock",
    "success"
  )
  createdPaymentIds.push(onlinePaymentId)

  const online = await collectCodPayment(onlinePaymentId, ADMIN_ID)

  check(
    "Online payment is rejected by the COD action",
    online.success === false,
    online
  )

  const onlinePayment = one<{
    status: string
    collected_at: number | null
    collected_by: number | null
  }>(
    "SELECT status, collected_at, collected_by FROM payments WHERE id = ?",
    onlinePaymentId
  )

  check(
    "Rejected online payment remains unchanged",
    onlinePayment.status === "success" &&
      onlinePayment.collected_at === null &&
      onlinePayment.collected_by === null,
    onlinePayment
  )
  check(
    "Rejected online payment writes no event or audit log",
    count(
      "SELECT COUNT(*) as c FROM payment_events WHERE payment_id = ?",
      onlinePaymentId
    ) === 0 &&
      count(
        "SELECT COUNT(*) as c FROM admin_logs WHERE entity = 'payment' AND entity_id = ?",
        onlinePaymentId
      ) === 0
  )

  /* 6. A stray COD gateway on an online order is still rejected. */
  const mismatchedOrderId = insertOrder("online", "shipped", 80_000)
  createdOrderIds.push(mismatchedOrderId)
  const strayCodPaymentId = insertPayment(
    mismatchedOrderId,
    80_000,
    "cod",
    "pending"
  )
  createdPaymentIds.push(strayCodPaymentId)

  const stray = await collectCodPayment(strayCodPaymentId, ADMIN_ID)

  check(
    "COD gateway on a non-COD order is rejected",
    stray.success === false,
    stray
  )
  check(
    "Rejected mismatched payment remains pending",
    one<{ status: string }>(
      "SELECT status FROM payments WHERE id = ?",
      strayCodPaymentId
    ).status === "pending"
  )

  /* 7. Failed attempts do not corrupt order or payment records. */
  check(
    "Order statuses remain unchanged after rejected attempts",
    one<{ status: string }>(
      "SELECT status FROM orders WHERE id = ?",
      earlyOrderId
    ).status === "processing" &&
      one<{ status: string }>(
        "SELECT status FROM orders WHERE id = ?",
        onlineOrderId
      ).status === "delivered" &&
      one<{ status: string }>(
        "SELECT status FROM orders WHERE id = ?",
        mismatchedOrderId
      ).status === "shipped"
  )
  check(
    "Successful order keeps its original status",
    one<{ status: string }>(
      "SELECT status FROM orders WHERE id = ?",
      mixedOrderId
    ).status === "shipped"
  )
}

async function cleanup() {
  for (const paymentId of createdPaymentIds) {
    raw.prepare("DELETE FROM payment_events WHERE payment_id = ?").run(paymentId)
    raw
      .prepare(
        "DELETE FROM admin_logs WHERE entity = 'payment' AND entity_id = ?"
      )
      .run(paymentId)
    raw.prepare("DELETE FROM payments WHERE id = ?").run(paymentId)
  }

  for (const orderId of createdOrderIds) {
    raw.prepare("DELETE FROM order_status_history WHERE order_id = ?").run(orderId)
    raw.prepare("DELETE FROM order_items WHERE order_id = ?").run(orderId)
    raw.prepare("DELETE FROM orders WHERE id = ?").run(orderId)
  }
}

main()
  .catch((error) => {
    failures += 1
    console.error("UNEXPECTED ERROR", error)
  })
  .finally(() => {
    cleanup()
    console.log(
      failures === 0
        ? "ALL COD COLLECTION CHECKS PASSED"
        : `${failures} COD COLLECTION CHECK(S) FAILED`
    )
    process.exitCode = failures === 0 ? 0 : 1
  })
