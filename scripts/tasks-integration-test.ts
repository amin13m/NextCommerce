import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-tasks-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: Boolean(condition), detail })
}

async function main() {
  const { db } = await import("@/db")
  const { and, desc, eq, isNull, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const tasksRepo = await import("@/app/feature/tasks/repository")
  const tasksService = await import("@/app/feature/tasks/service")
  const events = await import("@/app/feature/tasks/events")
  const inventoryRepo = await import(
    "@/app/feature/inventory/operations-repository"
  )

  const stamp = Date.now()
  const superUser = await authRepo.findUserById(1)
  check("super admin prerequisite exists", Boolean(superUser?.isSuperAdmin))
  if (!superUser) throw new Error("super admin missing")

  const roleRows = await db
    .select({
      id: schema.roles.id,
      key: schema.roles.key,
      name: schema.roles.name,
      isSuperAdmin: schema.roles.isSuperAdmin,
    })
    .from(schema.roles)
    .where(sql`${schema.roles.deletedAt} IS NULL`)

  const roleByKey = new Map(roleRows.map((role) => [role.key, role]))

  function makeUser(input: {
    id?: number
    name?: string
    isSuperAdmin?: boolean
    roleKeys?: string[]
    permissions: string[]
  }) {
    const roles = (input.roleKeys ?? [])
      .map((key) => roleByKey.get(key))
      .filter((role): role is NonNullable<typeof role> => Boolean(role))
      .map((role) => ({
        id: role.id,
        key: role.key,
        name: role.name,
        isSuperAdmin: Boolean(role.isSuperAdmin),
      }))

    return {
      id: input.id ?? 930_000,
      name: input.name ?? "کاربر تست وظیفه",
      email: `task-test-${input.id ?? 930_000}@example.com`,
      phone: null,
      role: "admin" as const,
      wallet: 0,
      isActive: true,
      avatarUrl: null,
      createdAt: new Date(),
      roles,
      permissions: input.permissions,
      isSuperAdmin: Boolean(input.isSuperAdmin),
      isStaff: true,
      staffActive: true,
    }
  }

  async function createTask(input: Parameters<typeof tasksRepo.insertTaskTx>[1]) {
    return db.transaction((tx) => tasksRepo.insertTaskTx(tx, input))
  }

  async function taskStatusById(id: number) {
    return db
      .select({ status: schema.tasks.status })
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id))
      .limit(1)
      .then((rows) => rows[0]?.status ?? null)
  }

  async function taskStatusByDedupe(key: string) {
    const row = await db
      .select({ status: schema.tasks.status })
      .from(schema.tasks)
      .where(eq(schema.tasks.dedupeKey, key))
      .orderBy(desc(schema.tasks.id))
      .limit(1)
      .then((rows) => rows[0])
    return row?.status ?? null
  }

  async function countOpenByDedupe(key: string) {
    const row = await db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.tasks)
      .where(
        and(
          eq(schema.tasks.dedupeKey, key),
          sql`${schema.tasks.status} IN ('pending','in_progress','waiting')`
        )
      )
      .then((rows) => rows[0])
    return Number(row?.total ?? 0)
  }

  const manager = makeUser({
    id: 2,
    permissions: ["tasks.view", "tasks.manage", "tasks.assign"],
  })

  /* ================= START / CLAIM / RELEASE ================= */

  const unassignedId = await createTask({
    type: "custom",
    title: `وظیفه بدون مسئول ${stamp}`,
    dedupeKey: `test:start:${stamp}`,
  })
  check("unassigned task is created", unassignedId !== null)
  if (!unassignedId) throw new Error("unassigned task missing")

  const started = await tasksService.startTask(manager, unassignedId)
  check("start claims an unassigned task", started.success, started.message)

  const startedRow = await db
    .select({
      assignedUserId: schema.tasks.assignedUserId,
      assignedRoleId: schema.tasks.assignedRoleId,
      status: schema.tasks.status,
    })
    .from(schema.tasks)
    .where(eq(schema.tasks.id, unassignedId))
    .then((rows) => rows[0])

  check(
    "start assigns the current user and sets in progress",
    startedRow?.assignedUserId === manager.id &&
      startedRow?.status === "in_progress"
  )

  const startedEvents = await db
    .select({ eventType: schema.taskHistory.eventType })
    .from(schema.taskHistory)
    .where(eq(schema.taskHistory.taskId, unassignedId))
  check(
    "start records claim and status history",
    ["claimed", "started"].every((event) =>
      startedEvents.some((row) => row.eventType === event)
    )
  )

  const released = await tasksService.releaseTask(manager, unassignedId)
  check("user can release their own assignment", released.success, released.message)

  const releasedRow = await db
    .select({
      assignedUserId: schema.tasks.assignedUserId,
      status: schema.tasks.status,
    })
    .from(schema.tasks)
    .where(eq(schema.tasks.id, unassignedId))
    .then((rows) => rows[0])

  check(
    "release clears the user and returns the task to pending",
    releasedRow?.assignedUserId === null && releasedRow?.status === "pending"
  )

  const roleKey = "admin_manager"
  const role = roleByKey.get(roleKey)
  check("role claim fixture exists", Boolean(role))
  if (!role) throw new Error("role missing")

  const roleClaimer = makeUser({
    id: 3,
    roleKeys: [roleKey],
    permissions: ["tasks.view", "tasks.manage"],
  })

  const roleTaskId = await createTask({
    type: "custom",
    title: `وظیفه نقش ${stamp}`,
    assignedRoleId: role.id,
    dedupeKey: `test:role:${stamp}`,
  })
  check("role task is created", roleTaskId !== null)
  if (!roleTaskId) throw new Error("role task missing")

  const roleStart = await tasksService.startTask(roleClaimer, roleTaskId)
  check("role member can claim a role-assigned task", roleStart.success, roleStart.message)

  const roleRow = await db
    .select({
      assignedUserId: schema.tasks.assignedUserId,
      assignedRoleId: schema.tasks.assignedRoleId,
    })
    .from(schema.tasks)
    .where(eq(schema.tasks.id, roleTaskId))
    .then((rows) => rows[0])

  check(
    "role claim preserves the original role for tracking",
    roleRow?.assignedUserId === roleClaimer.id &&
      roleRow?.assignedRoleId === role.id
  )

  const otherUserTaskId = await createTask({
    type: "custom",
    title: `وظیفه کاربر دیگر ${stamp}`,
    assignedUserId: 4,
    dedupeKey: `test:other:${stamp}`,
  })
  check("other user's task is created", otherUserTaskId !== null)
  if (!otherUserTaskId) throw new Error("other task missing")

  const unauthorizedStart = await tasksService.startTask(
    manager,
    otherUserTaskId
  )
  check(
    "unauthorized user cannot claim another user's task",
    unauthorizedStart.success === false,
    unauthorizedStart.message
  )

  const releaseOther = await tasksService.releaseTask(manager, otherUserTaskId)
  check(
    "user without unassign permission cannot release another user's task",
    releaseOther.success === false,
    releaseOther.message
  )

  /* ================= ASSIGNMENT PERMISSIONS ================= */

  const assignOnly = makeUser({
    id: 3,
    roleKeys: [roleKey],
    permissions: ["tasks.view", "tasks.manage", "tasks.assign"],
  })
  const reassigner = makeUser({
    id: 2,
    roleKeys: [roleKey],
    permissions: ["tasks.view", "tasks.manage", "tasks.reassign"],
  })

  const roleOwnedId = await createTask({
    type: "custom",
    title: `وظیفه نقش برای تخصیص ${stamp}`,
    assignedRoleId: role.id,
    assignedUserId: 9,
    dedupeKey: `test:assign:${stamp}`,
  })
  check("assignment test task is created", roleOwnedId !== null)
  if (!roleOwnedId) throw new Error("assignment task missing")

  const assignWithoutReassign = await tasksService.assignTask(assignOnly, {
    taskId: roleOwnedId,
    assignedUserId: 3,
    assignedRoleId: null,
    note: "تلاش تخصیص مجدد",
  })
  check(
    "tasks.assign alone cannot reassign another user's task",
    assignWithoutReassign.success === false,
    assignWithoutReassign.message
  )

  const reassignSuccess = await tasksService.assignTask(reassigner, {
    taskId: roleOwnedId,
    assignedUserId: 4,
    assignedRoleId: null,
    note: "تخصیص مجدد مجاز",
  })
  check(
    "tasks.reassign can move a visible task to another user",
    reassignSuccess.success,
    reassignSuccess.message
  )

  const hiddenTaskId = await createTask({
    type: "custom",
    title: `وظیفه پنهان ${stamp}`,
    assignedUserId: 9,
    dedupeKey: `test:hidden:${stamp}`,
  })

  const visibleList = await tasksService.getTasks(assignOnly, {
    status: "all",
    search: `وظیفه پنهان ${stamp}`,
  })
  check(
    "tasks.assign does not grant unrestricted task visibility",
    visibleList.items.length === 0
  )
  check("hidden task fixture exists", hiddenTaskId !== null)

  const protectedTaskId = await createTask({
    type: "custom",
    title: `وظیفه مدیر ${stamp}`,
    assignedUserId: superUser.id,
    dedupeKey: `test:protected:${stamp}`,
  })
  check("protected manager task is created", protectedTaskId !== null)
  if (!protectedTaskId) throw new Error("protected task missing")

  const overrideWithoutReason = await tasksService.assignTask(reassigner, {
    taskId: protectedTaskId,
    assignedUserId: null,
    assignedRoleId: null,
  })
  check(
    "manager-owned task is protected from ordinary reassignment",
    overrideWithoutReason.success === false,
    overrideWithoutReason.message
  )

  const globalManager = makeUser({
    id: 2,
    permissions: [
      "tasks.view",
      "tasks.manage",
      "tasks.reassign",
      "tasks.manage_all",
    ],
  })

  const overrideNoReason = await tasksService.assignTask(globalManager, {
    taskId: protectedTaskId,
    assignedUserId: null,
    assignedRoleId: null,
  })
  check(
    "administrative override requires a mandatory reason",
    overrideNoReason.success === false,
    overrideNoReason.message
  )

  const overrideWithReason = await tasksService.assignTask(globalManager, {
    taskId: protectedTaskId,
    assignedUserId: null,
    assignedRoleId: null,
    note: "بازتخصیص با مجوز مدیریت کل",
  })
  check(
    "administrative override succeeds with permission and reason",
    overrideWithReason.success,
    overrideWithReason.message
  )

  /* ================= COMPLETION + LIST FILTERS ================= */

  const listTaskId = await createTask({
    type: "custom",
    title: `وظیفه لیست ${stamp}`,
    assignedUserId: manager.id,
    dedupeKey: `test:list:${stamp}`,
  })
  check("list fixture task is created", listTaskId !== null)
  if (!listTaskId) throw new Error("list task missing")

  const complete = await tasksService.updateTaskStatus(
    manager,
    listTaskId,
    "completed",
    "پایان کار"
  )
  check("authorized manager can complete a custom task", complete.success, complete.message)

  const openList = await tasksService.getTasks(globalManager, {
    status: "open",
    search: `وظیفه لیست ${stamp}`,
  })
  const completedList = await tasksService.getTasks(globalManager, {
    status: "completed",
    search: `وظیفه لیست ${stamp}`,
  })
  check(
    "completed tasks disappear from the open list but remain in history",
    openList.items.length === 0 && completedList.items.length === 1
  )
  check(
    "completed task exposes completion source and timestamp",
    completedList.items[0]?.completionSource === "manual" &&
      completedList.items[0]?.completedAt !== null
  )

  const businessTaskId = await createTask({
    type: "order_review",
    title: `بررسی سفارش تست ${stamp}`,
    relatedType: "order",
    relatedId: 880_000 + (stamp % 1000),
    assignedUserId: manager.id,
    dedupeKey: `test:business:${stamp}`,
  })
  check("business task fixture is created", businessTaskId !== null)
  if (!businessTaskId) throw new Error("business task missing")

  const manualBusinessComplete = await tasksService.updateTaskStatus(
    manager,
    businessTaskId,
    "completed",
    "تلاش تکمیل دستی"
  )
  check(
    "business-owned task cannot be manually completed without override",
    manualBusinessComplete.success === false,
    manualBusinessComplete.message
  )

  const overrideComplete = await tasksService.updateTaskStatus(
    globalManager,
    businessTaskId,
    "completed",
    "تکمیل با مجوز مدیریت کل"
  )
  check(
    "business task override requires elevated permission and reason",
    overrideComplete.success,
    overrideComplete.message
  )

  /* ================= REOPENING ================= */

  const reopenFixture = await createTask({
    type: "custom",
    title: `وظیفه بازگشایی ${stamp}`,
    assignedUserId: manager.id,
    dedupeKey: `test:reopen:${stamp}`,
  })
  check("reopen fixture is created", reopenFixture !== null)
  if (!reopenFixture) throw new Error("reopen fixture missing")

  await tasksService.updateTaskStatus(
    manager,
    reopenFixture,
    "completed",
    "پایان اولیه"
  )

  const reopenWithoutPermission = await tasksService.reopenTask(
    manager,
    reopenFixture,
    "نیاز به ادامه کار"
  )
  check(
    "reopening requires the dedicated permission",
    reopenWithoutPermission.success === false,
    reopenWithoutPermission.message
  )

  const managerReopener = makeUser({
    id: manager.id,
    permissions: [
      "tasks.view",
      "tasks.manage",
      "tasks.assign",
      "tasks.reopen",
    ],
  })

  const reopenSuccess = await tasksService.reopenTask(
    managerReopener,
    reopenFixture,
    "مشتری نیاز به اصلاح دارد"
  )
  check("authorized user can reopen a completed task", reopenSuccess.success, reopenSuccess.message)

  const reopenRow = await db
    .select({ status: schema.tasks.status })
    .from(schema.tasks)
    .where(eq(schema.tasks.id, reopenFixture))
    .then((rows) => rows[0])
  check("reopened task returns to in progress", reopenRow?.status === "in_progress")

  const reopenHistory = await db
    .select({
      eventType: schema.taskHistory.eventType,
      metadata: schema.taskHistory.metadata,
    })
    .from(schema.taskHistory)
    .where(eq(schema.taskHistory.taskId, reopenFixture))
    .orderBy(desc(schema.taskHistory.id))
  check(
    "reopening preserves the previous completion in history",
    reopenHistory.some((row) => row.eventType === "reopened") &&
      reopenHistory.some((row) => row.eventType === "completed")
  )

  /* ================= AUTOMATIC RESOLUTION ================= */

  const orderId = 880_000 + (stamp % 5000)

  await db.transaction((tx) =>
    events.onOrderCreatedTx(tx, {
      orderId,
      customerName: "مشتری تست",
      total: 100_000,
      itemCount: 1,
      productIds: [],
    })
  )
  check(
    "order created event creates a review task",
    (await taskStatusByDedupe(`order:${orderId}:review`)) === "pending"
  )

  await db.transaction((tx) =>
    events.onOrderConfirmedTx(tx, {
      orderId,
      actorId: superUser.id,
      eventType: "order.processing",
    })
  )
  check(
    "order confirmation completes the review task",
    (await taskStatusByDedupe(`order:${orderId}:review`)) === "completed"
  )

  await db.transaction((tx) =>
    events.onFulfillmentAssignedTx(tx, {
      fulfillmentId: 424_242,
      orderId,
      status: "courier_assigned",
      assignedUserId: null,
      courierId: superUser.id,
      actorId: superUser.id,
    })
  )
  check(
    "actual courier assignment completes the assignment task",
    (await taskStatusByDedupe(`order:${orderId}:courier_assignment`)) ===
      "completed"
  )

  await createTask({
    type: "delivery_failure",
    title: `تحویل ناموفق ${orderId}`,
    relatedType: "order",
    relatedId: orderId,
    dedupeKey: `order:${orderId}:delivery_failure`,
  })
  await createTask({
    type: "delivery_exception",
    title: `استثنای تحویل ${orderId}`,
    relatedType: "order",
    relatedId: orderId,
    dedupeKey: `order:${orderId}:exception`,
  })

  await db.transaction((tx) =>
    events.onOrderDeliveredTx(tx, { orderId, actorId: superUser.id })
  )
  await db.transaction((tx) =>
    events.onOrderDeliveredTx(tx, { orderId, actorId: superUser.id })
  )

  check(
    "successful delivery resolves delivery failure and exception tasks",
    (await taskStatusByDedupe(`order:${orderId}:delivery_failure`)) ===
      "completed" &&
      (await taskStatusByDedupe(`order:${orderId}:exception`)) === "completed"
  )

  const deliveryFailureHistory = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.taskHistory)
    .innerJoin(schema.tasks, eq(schema.tasks.id, schema.taskHistory.taskId))
    .where(
      and(
        eq(schema.tasks.dedupeKey, `order:${orderId}:delivery_failure`),
        eq(schema.taskHistory.eventType, "completed")
      )
    )
    .then((rows) => Number(rows[0]?.total ?? 0))
  check(
    "automatic resolution is idempotent",
    deliveryFailureHistory === 1
  )

  const refundPaymentId = 770_000 + (stamp % 1000)

  await createTask({
    type: "refund_review",
    title: `بازگشت وجه سفارش ${orderId}`,
    relatedType: "order",
    relatedId: orderId,
    dedupeKey: `order:${orderId}:refund_review`,
  })
  await createTask({
    type: "refund_review",
    title: `بازگشت وجه پرداخت ${refundPaymentId}`,
    relatedType: "payment",
    relatedId: refundPaymentId,
    dedupeKey: `payment:${refundPaymentId}:refund_review`,
  })

  await db.transaction((tx) =>
    events.onRefundTx(tx, {
      orderId,
      paymentId: refundPaymentId,
      amount: 100_000,
      message: "بازگشت موفق",
    })
  )
  check(
    "successful refund resolves the order-level refund task",
    (await taskStatusByDedupe(`order:${orderId}:refund_review`)) ===
      "completed"
  )
  check(
    "successful refund keeps the payment-level verification task open",
    (await taskStatusByDedupe(
      `payment:${refundPaymentId}:refund_review`
    )) === "pending"
  )

  const cancelOrderId = orderId + 1
  for (const dedupe of ["fulfillment", "delivery"]) {
    await createTask({
      type: dedupe === "delivery" ? "courier_delivery" : "order_fulfillment",
      title: `وظیفه لغو ${dedupe} ${cancelOrderId}`,
      relatedType: "order",
      relatedId: cancelOrderId,
      dedupeKey: `order:${cancelOrderId}:${dedupe}`,
    })
  }
  await createTask({
    type: "support_case",
    title: `پرونده پشتیبانی ${cancelOrderId}`,
    relatedType: "order",
    relatedId: cancelOrderId,
    dedupeKey: `order:${cancelOrderId}:support_cancel`,
  })
  await createTask({
    type: "refund_review",
    title: `بازگشت وجه لغو ${cancelOrderId}`,
    relatedType: "order",
    relatedId: cancelOrderId,
    dedupeKey: `order:${cancelOrderId}:refund_review`,
  })

  await db.transaction((tx) =>
    events.onOrderCancelledTx(tx, {
      orderId: cancelOrderId,
      actorId: superUser.id,
      customerInitiated: true,
      wasPaid: true,
    })
  )

  check(
    "order cancellation closes obsolete fulfillment and delivery tasks",
    (await taskStatusByDedupe(`order:${cancelOrderId}:fulfillment`)) ===
      "cancelled" &&
      (await taskStatusByDedupe(`order:${cancelOrderId}:delivery`)) ===
        "cancelled"
  )
  check(
    "order cancellation preserves support and financial review tasks",
    (await taskStatusByDedupe(`order:${cancelOrderId}:support_cancel`)) ===
      "pending" &&
      (await taskStatusByDedupe(`order:${cancelOrderId}:refund_review`)) ===
        "pending"
  )

  /* ================= LOW STOCK ================= */

  const product = await db
    .select({ id: schema.products.id, name: schema.products.name })
    .from(schema.products)
    .where(isNull(schema.products.deletedAt))
    .limit(1)
    .then((rows) => rows[0])
  check("product prerequisite exists", Boolean(product))
  if (!product) throw new Error("product missing")

  await db.transaction((tx) =>
    tasksRepo.closeTasksByDedupeKeyTx(
      tx,
      `inventory:low:${product.id}`,
      superUser.id,
      "بستن وظیفه قبلی برای تست"
    )
  )

  const thresholdRow = await db
    .select({ value: schema.storeSettings.value })
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.key, "inventory.lowStockThreshold"))
    .limit(1)
    .then((rows) => rows[0])

  let threshold = 10
  try {
    const parsed = thresholdRow?.value ? JSON.parse(thresholdRow.value) : 10
    if (typeof parsed === "number") threshold = parsed
  } catch {
    threshold = 10
  }

  await db
    .update(schema.products)
    .set({ stock: threshold })
    .where(eq(schema.products.id, product.id))

  await db.transaction((tx) =>
    events.onInventoryAdjustedTx(tx, {
      productId: product.id,
      productName: product.name,
      before: threshold + 5,
      after: threshold,
      mode: "set",
    })
  )
  check(
    "low stock creates an inventory task",
    (await countOpenByDedupe(`inventory:low:${product.id}`)) === 1
  )

  await db
    .update(schema.products)
    .set({ stock: threshold + 40 })
    .where(eq(schema.products.id, product.id))

  await db.transaction((tx) =>
    events.onInventoryAdjustedTx(tx, {
      productId: product.id,
      productName: product.name,
      before: threshold,
      after: threshold + 40,
      mode: "increment",
      suppressReceiveTask: true,
    })
  )
  check(
    "stock restoration resolves the low stock task",
    (await countOpenByDedupe(`inventory:low:${product.id}`)) === 0
  )

  /* ================= INVENTORY RECEIPT ================= */

  const warehouse = await db
    .select({ id: schema.warehouses.id })
    .from(schema.warehouses)
    .where(eq(schema.warehouses.isActive, true))
    .limit(1)
    .then((rows) => rows[0])
  check("warehouse prerequisite exists", Boolean(warehouse))
  if (!warehouse) throw new Error("warehouse missing")

  const stockBefore = await db
    .select({ stock: schema.products.stock })
    .from(schema.products)
    .where(eq(schema.products.id, product.id))
    .then((rows) => Number(rows[0]?.stock ?? 0))

  const legacyReceiptTaskId = await createTask({
    type: "inventory_receive",
    title: `پیگیری رسید ${stamp}`,
    relatedType: "product",
    relatedId: product.id,
    dedupeKey: `test:receive:${stamp}`,
  })
  check("legacy receipt task is created", legacyReceiptTaskId !== null)

  const receipt = await inventoryRepo.createReceiptRepository(
    {
      warehouseId: warehouse.id,
      productId: product.id,
      variantId: null,
      quantity: 3,
      reference: `TEST-${stamp}`,
    },
    superUser.id
  )

  await inventoryRepo.confirmReceiptRepository(receipt.id, superUser.id)

  check(
    "receipt confirmation completes the existing receipt task",
    (await taskStatusById(legacyReceiptTaskId!)) === "completed"
  )

  const redundantDedupe = `inventory:receive:${product.id}:${stockBefore + 3}`
  const redundant = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
    .where(eq(schema.tasks.dedupeKey, redundantDedupe))
    .then((rows) => Number(rows[0]?.total ?? 0))
  check(
    "receipt confirmation does not create a redundant receive task",
    redundant === 0
  )

  const receiptHistory = await db
    .select({ metadata: schema.taskHistory.metadata })
    .from(schema.taskHistory)
    .where(eq(schema.taskHistory.taskId, legacyReceiptTaskId!))
    .orderBy(desc(schema.taskHistory.id))
    .limit(1)
    .then((rows) => rows[0]?.metadata ?? null)

  check(
    "automatic receipt completion records a machine-readable rule",
    typeof receiptHistory === "string" &&
      receiptHistory.includes("inventory.receipt.confirmed")
  )

  /* ================= RESULTS ================= */

  const passed = results.filter((result) => result.passed).length
  for (const result of results) {
    console.log(
      `${result.passed ? "PASS" : "FAIL"} — ${result.name}${
        result.detail ? ` (${result.detail})` : ""
      }`
    )
  }

  console.log(`\n${passed}/${results.length} checks passed`)
  if (passed !== results.length) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
