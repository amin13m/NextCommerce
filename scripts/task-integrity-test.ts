import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-task-integrity-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: unknown) {
  results.push({
    name,
    passed: Boolean(condition),
    detail: detail === undefined ? undefined : String(detail).slice(0, 400),
  })
}

async function main() {
  const { db } = await import("@/db")
  const { and, desc, eq, isNull, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const policy = await import("@/app/feature/tasks/policy")
  const tasksRepo = await import("@/app/feature/tasks/repository")
  const tasksService = await import("@/app/feature/tasks/service")
  const business = await import("@/app/feature/tasks/business-service")

  const stamp = Date.now()

  /* ================= HELPERS ================= */

  function makeUser(input: {
    id?: number
    permissions: string[]
    roleKeys?: string[]
    isSuperAdmin?: boolean
  }) {
    return {
      id: input.id ?? 960_000,
      name: "کاربر تست یکپارچگی",
      email: `task-integrity-${input.id ?? 960_000}@example.com`,
      phone: null,
      role: "admin" as const,
      wallet: 0,
      isActive: true,
      avatarUrl: null,
      createdAt: new Date(),
      roles: (input.roleKeys ?? []).map((key) => {
        const role = roleByKey.get(key)
        return {
          id: role?.id ?? 0,
          key,
          name: role?.name ?? key,
          isSuperAdmin: Boolean(role?.isSuperAdmin),
        }
      }),
      permissions: input.permissions,
      isSuperAdmin: Boolean(input.isSuperAdmin),
      isStaff: true,
      staffActive: true,
    }
  }

  async function createTask(input: Parameters<typeof tasksRepo.insertTaskTx>[1]) {
    return db.transaction((tx) => tasksRepo.insertTaskTx(tx, input))
  }

  async function taskRow(taskId: number) {
    return db
      .select({ status: schema.tasks.status, notes: schema.tasks.notes })
      .from(schema.tasks)
      .where(eq(schema.tasks.id, taskId))
      .limit(1)
      .then((rows) => rows[0] ?? null)
  }

  async function latestTaskHistory(taskId: number) {
    return db
      .select({
        eventType: schema.taskHistory.eventType,
        note: schema.taskHistory.note,
        metadata: schema.taskHistory.metadata,
      })
      .from(schema.taskHistory)
      .where(eq(schema.taskHistory.taskId, taskId))
      .orderBy(desc(schema.taskHistory.id))
      .limit(1)
      .then((rows) => rows[0] ?? null)
  }

  async function countTaskHistory(taskId: number, eventType: string) {
    const rows = await db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.taskHistory)
      .where(
        and(
          eq(schema.taskHistory.taskId, taskId),
          eq(schema.taskHistory.eventType, eventType)
        )
      )
    return Number(rows[0]?.total ?? 0)
  }

  async function orderRow(orderId: number) {
    return db
      .select({ status: schema.orders.status })
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1)
      .then((rows) => rows[0] ?? null)
  }

  async function countOrderHistory(orderId: number) {
    const rows = await db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.orderStatusHistory)
      .where(eq(schema.orderStatusHistory.orderId, orderId))
    return Number(rows[0]?.total ?? 0)
  }

  async function paymentCollectedAt(paymentId: number) {
    return db
      .select({ collectedAt: schema.payments.collectedAt })
      .from(schema.payments)
      .where(eq(schema.payments.id, paymentId))
      .limit(1)
      .then((rows) => rows[0]?.collectedAt ?? null)
  }

  async function receiptStatus(receiptId: number) {
    return db
      .select({ status: schema.inventoryReceipts.status })
      .from(schema.inventoryReceipts)
      .where(eq(schema.inventoryReceipts.id, receiptId))
      .limit(1)
      .then((rows) => rows[0]?.status ?? null)
  }

  async function productStock(productId: number) {
    return db
      .select({ stock: schema.products.stock })
      .from(schema.products)
      .where(eq(schema.products.id, productId))
      .limit(1)
      .then((rows) => rows[0]?.stock ?? null)
  }

  function parseMetadata(value: string | null): Record<string, unknown> {
    if (!value) return {}
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }

  /* ================= ROLE / PERMISSION FIXTURES ================= */

  const roleRows = await db
    .select({
      id: schema.roles.id,
      key: schema.roles.key,
      name: schema.roles.name,
      isSuperAdmin: schema.roles.isSuperAdmin,
    })
    .from(schema.roles)
    .where(isNull(schema.roles.deletedAt))

  const roleByKey = new Map(roleRows.map((role) => [role.key, role]))

  const rolePermissionRows = await db
    .select({
      roleId: schema.rolePermissions.roleId,
      key: schema.permissions.key,
    })
    .from(schema.rolePermissions)
    .innerJoin(
      schema.permissions,
      eq(schema.permissions.id, schema.rolePermissions.permissionId)
    )

  const rolePermissions = new Map<number, string[]>()

  for (const row of rolePermissionRows) {
    const list = rolePermissions.get(row.roleId) ?? []
    list.push(row.key)
    rolePermissions.set(row.roleId, list)
  }

  const superUser = await authRepo.findUserById(1)
  const manager = await authRepo.findUserById(3)
  const support = await authRepo.findUserById(33)
  const analyst = await authRepo.findUserById(9)

  check("fixtures: super admin exists", Boolean(superUser?.isSuperAdmin))
  check(
    "fixtures: manager holds tasks.manage",
    Boolean(manager?.permissions.includes("tasks.manage"))
  )
  check(
    "fixtures: support agent holds tasks.manage but not tasks.manage_all",
    Boolean(
      support?.permissions.includes("tasks.manage") &&
        !support?.permissions.includes("tasks.manage_all")
    )
  )
  check(
    "fixtures: analyst holds no task workflow permission",
    Boolean(analyst && !analyst.permissions.includes("tasks.manage"))
  )

  if (!superUser || !manager || !support || !analyst) {
    throw new Error("missing task integrity fixtures")
  }

  const customerSupportRole = roleByKey.get("customer_support")

  /* ==================================================================
     1. AUTOMATIC ASSIGNMENT ELIGIBILITY (table driven, all event roles)
     ================================================================== */

  const autoAssignmentEntries = Object.entries(
    policy.TASK_AUTO_ASSIGNMENT_ROLE_KEYS
  )

  check(
    "auto assignment table covers every event role",
    autoAssignmentEntries.length >= 10,
    autoAssignmentEntries.map(([type, role]) => `${type}→${role}`).join(", ")
  )

  for (const [taskType, roleKey] of autoAssignmentEntries) {
    const role = roleByKey.get(roleKey)

    check(
      `auto assignment: selected ${taskType} role "${roleKey}" exists`,
      Boolean(role),
      roleKey
    )

    if (!role) continue

    const permissions = rolePermissions.get(role.id) ?? []

    check(
      `auto assignment: "${roleKey}" can execute ${taskType}`,
      policy.canExecuteTask(
        { type: taskType },
        { isSuperAdmin: Boolean(role.isSuperAdmin), permissions }
      ),
      JSON.stringify(permissions)
    )
  }

  const supportPermissions = customerSupportRole
    ? (rolePermissions.get(customerSupportRole.id) ?? [])
    : []

  check(
    "regression: delivery_failure requires a permission customer_support does not hold",
    !supportPermissions.some((permission) =>
      policy.getTaskExecutionPermissions({ type: "delivery_failure" }).includes(
        permission
      )
    ),
    JSON.stringify(supportPermissions)
  )

  check(
    "regression: delivery_failure is no longer auto-assigned to customer_support",
    String(policy.TASK_AUTO_ASSIGNMENT_ROLE_KEYS.delivery_failure) !==
      "customer_support",
    policy.TASK_AUTO_ASSIGNMENT_ROLE_KEYS.delivery_failure
  )

  /* ==================================================================
     2. ENTITY BINDING (cross-entity ids rejected without side effects)
     ================================================================== */

  const pendingOrder = await db
    .select({ id: schema.orders.id, status: schema.orders.status })
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.status, "pending"),
        eq(schema.orders.paymentMethod, "cod")
      )
    )
    .orderBy(desc(schema.orders.id))
    .limit(2)

  const shippedOrder = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.status, "shipped"),
        eq(schema.orders.paymentMethod, "cod")
      )
    )
    .orderBy(desc(schema.orders.id))
    .limit(2)

  const pendingOrderId = pendingOrder[0]?.id ?? null
  const otherOrderId = pendingOrder[1]?.id ?? null
  const shippedOrderId = shippedOrder[0]?.id ?? null
  const otherShippedOrderId = shippedOrder[1]?.id ?? null

  check(
    "fixtures: two pending COD orders exist",
    pendingOrderId !== null && otherOrderId !== null,
    `${pendingOrderId}/${otherOrderId}`
  )
  check(
    "fixtures: two shipped COD orders exist",
    shippedOrderId !== null && otherShippedOrderId !== null,
    `${shippedOrderId}/${otherShippedOrderId}`
  )

  if (
    pendingOrderId === null ||
    otherOrderId === null ||
    shippedOrderId === null ||
    otherShippedOrderId === null
  ) {
    throw new Error("missing order fixtures")
  }

  /* 2a. order task cannot act on another order */
  const orderReviewTaskId = await createTask({
    type: "order_review",
    title: `بررسی سفارش اتصال ${stamp}`,
    relatedType: "order",
    relatedId: pendingOrderId,
    dedupeKey: `test:integrity:order_review:${stamp}`,
  })

  check("fixture: order review task created", orderReviewTaskId !== null)
  if (!orderReviewTaskId) throw new Error("order review task missing")

  const historyBefore = await countOrderHistory(pendingOrderId)

  const foreignOrderAttempt = await business.runTaskBusinessOperation(
    superUser,
    orderReviewTaskId,
    { orderId: otherOrderId }
  )

  check(
    "order task rejects a submitted order id that is not its linked order",
    foreignOrderAttempt.success === false &&
      Boolean(foreignOrderAttempt.message?.includes("مطابقت ندارد")),
    foreignOrderAttempt.message
  )
  check(
    "rejected cross-order operation leaves the linked order untouched",
    (await orderRow(pendingOrderId))?.status === "pending"
  )
  check(
    "rejected cross-order operation writes no order status history",
    (await countOrderHistory(pendingOrderId)) === historyBefore
  )
  check(
    "rejected cross-order operation keeps the task open",
    (await taskRow(orderReviewTaskId))?.status !== "completed"
  )

  /* 2b. payment id of another order is rejected */
  const codTaskId = await createTask({
    type: "cod_collection",
    title: `وصول COD اتصال ${stamp}`,
    relatedType: "order",
    relatedId: shippedOrderId,
    dedupeKey: `test:integrity:cod:${stamp}`,
  })

  check("fixture: COD task created", codTaskId !== null)
  if (!codTaskId) throw new Error("COD task missing")

  const orderPayments = await db
    .select({
      id: schema.payments.id,
      orderId: schema.payments.orderId,
      collectedAt: schema.payments.collectedAt,
    })
    .from(schema.payments)
    .where(
      sql`${schema.payments.orderId} IN (${shippedOrderId}, ${otherShippedOrderId})`
    )

  const ownPayment = orderPayments.find(
    (payment) => payment.orderId === shippedOrderId
  )
  const foreignPayment = orderPayments.find(
    (payment) => payment.orderId === otherShippedOrderId
  )

  check(
    "fixtures: both shipped orders have a payment row",
    Boolean(ownPayment && foreignPayment),
    JSON.stringify(orderPayments.map((payment) => payment.id))
  )

  if (ownPayment && foreignPayment) {
    const foreignPaymentAttempt = await business.runTaskBusinessOperation(
      superUser,
      codTaskId,
      { paymentId: foreignPayment.id }
    )

    check(
      "COD task rejects a payment that belongs to another order",
      foreignPaymentAttempt.success === false &&
        Boolean(foreignPaymentAttempt.message?.includes("مطابقت ندارد")),
      foreignPaymentAttempt.message
    )
    check(
      "rejected cross-order payment leaves the target payment uncollected",
      (await paymentCollectedAt(foreignPayment.id)) === null
    )
    check(
      "rejected cross-order payment leaves the task open",
      (await taskRow(codTaskId))?.status !== "completed"
    )
  }

  /* 2c. receipt id of another product is rejected */
  const [stockProduct, otherStockProduct] = await db
    .select({ id: schema.products.id, name: schema.products.name })
    .from(schema.products)
    .where(isNull(schema.products.deletedAt))
    .orderBy(schema.products.id)
    .limit(2)

  const warehouse = await db
    .select({ id: schema.warehouses.id })
    .from(schema.warehouses)
    .limit(1)
    .then((rows) => rows[0] ?? null)

  check(
    "fixtures: two products and a warehouse exist",
    Boolean(stockProduct && otherStockProduct && warehouse)
  )

  if (stockProduct && otherStockProduct && warehouse) {
    const [ownReceipt] = await db
      .insert(schema.inventoryReceipts)
      .values({
        warehouseId: warehouse.id,
        productId: stockProduct.id,
        variantId: null,
        quantity: 5,
        status: "pending",
        reference: `test-own-${stamp}`,
        createdBy: superUser.id,
      })
      .returning({ id: schema.inventoryReceipts.id })

    const [foreignReceipt] = await db
      .insert(schema.inventoryReceipts)
      .values({
        warehouseId: warehouse.id,
        productId: otherStockProduct.id,
        variantId: null,
        quantity: 7,
        status: "pending",
        reference: `test-foreign-${stamp}`,
        createdBy: superUser.id,
      })
      .returning({ id: schema.inventoryReceipts.id })

    check(
      "fixtures: pending receipts for two products created",
      Boolean(ownReceipt?.id && foreignReceipt?.id)
    )

    const receiptTaskId = await createTask({
      type: "inventory_receive",
      title: `رسید اتصال ${stamp}`,
      relatedType: "product",
      relatedId: stockProduct.id,
      dedupeKey: `test:integrity:receipt:${stamp}`,
    })

    check("fixture: receipt task created", receiptTaskId !== null)
    if (!receiptTaskId) throw new Error("receipt task missing")

    const foreignStockBefore = await productStock(otherStockProduct.id)
    const ownStockBefore = await productStock(stockProduct.id)

    const foreignReceiptAttempt = await business.runTaskBusinessOperation(
      superUser,
      receiptTaskId,
      { receiptId: foreignReceipt.id }
    )

    check(
      "receipt task rejects a pending receipt of another product",
      foreignReceiptAttempt.success === false &&
        Boolean(foreignReceiptAttempt.message?.includes("متعلق به موجودی")),
      foreignReceiptAttempt.message
    )
    check(
      "rejected cross-product receipt stays pending",
      (await receiptStatus(foreignReceipt.id)) === "pending"
    )
    check(
      "rejected cross-product receipt does not move the other product stock",
      (await productStock(otherStockProduct.id)) === foreignStockBefore
    )
    check(
      "rejected cross-product receipt keeps the task open",
      (await taskRow(receiptTaskId))?.status !== "completed"
    )

    /* 2d. positive control: the task's own receipt is accepted */
    const ownReceiptAttempt = await business.runTaskBusinessOperation(
      superUser,
      receiptTaskId,
      { receiptId: ownReceipt.id }
    )

    check(
      "receipt task accepts its own pending receipt",
      ownReceiptAttempt.success === true,
      ownReceiptAttempt.message
    )
    check(
      "accepted receipt is confirmed",
      (await receiptStatus(ownReceipt.id)) === "confirmed"
    )
    check(
      "accepted receipt increases the linked product stock",
      (await productStock(stockProduct.id)) === (ownStockBefore ?? 0) + 5,
      `${ownStockBefore} → ${await productStock(stockProduct.id)}`
    )
    check(
      "receipt task is completed after the operation",
      (await taskRow(receiptTaskId))?.status === "completed"
    )
  }

  /* ==================================================================
     3. HISTORY REFERENCES THE OPERATION'S OWN ENTITY
     ================================================================== */

  if (ownPayment) {
    const collectAttempt = await business.runTaskBusinessOperation(
      superUser,
      codTaskId,
      { paymentId: ownPayment.id, note: "وصول COD تست یکپارچگی" }
    )

    check(
      "COD task collects its own order payment",
      collectAttempt.success === true,
      collectAttempt.message
    )
    check(
      "collected payment records the collection time",
      (await paymentCollectedAt(ownPayment.id)) !== null
    )
    check(
      "COD task is completed after a successful operation",
      (await taskRow(codTaskId))?.status === "completed"
    )

    const completionHistory = await latestTaskHistory(codTaskId)
    const completionMetadata = parseMetadata(
      completionHistory?.metadata ?? null
    )

    check(
      "completion history records the payment that was actually modified",
      completionMetadata.entityType === "payment" &&
        completionMetadata.entityId === ownPayment.id,
      JSON.stringify(completionMetadata)
    )
    check(
      "completion history records the business rule from the policy table",
      completionMetadata.rule === "payment.cod_collected",
      JSON.stringify(completionMetadata)
    )
  }

  /* ==================================================================
     4. OPERATION / COMPLETION TRANSACTION GAP
     ================================================================== */

  const deliveryTaskId = await createTask({
    type: "courier_delivery",
    title: `تحویل شکست تراکنش ${stamp}`,
    relatedType: "order",
    relatedId: shippedOrderId,
    dedupeKey: `test:integrity:delivery:${stamp}`,
  })

  check("fixture: delivery task created", deliveryTaskId !== null)
  if (!deliveryTaskId) throw new Error("delivery task missing")

  /*
   * Failure injection: the business mutation succeeds, the completion UPDATE
   * aborts — exactly the split-transaction case the audit flagged.
   */
  await db.run(
    sql.raw(`CREATE TRIGGER task_integrity_block_completion
      BEFORE UPDATE ON tasks
      WHEN NEW.id = ${deliveryTaskId} AND NEW.status = 'completed'
      BEGIN
        SELECT RAISE(ABORT, 'injected task completion failure');
      END`)
  )

  const injectedAttempt = await business.runTaskBusinessOperation(
    superUser,
    deliveryTaskId,
    { note: "تحویل موفق با شکست مصنوعی تکمیل" }
  )

  check(
    "committed operation is not reported as a failure when completion fails",
    injectedAttempt.success === true,
    injectedAttempt.message
  )
  check(
    "committed operation leaves the order delivered",
    (await orderRow(shippedOrderId))?.status === "delivered"
  )
  check(
    "failed completion leaves the task open",
    (await taskRow(deliveryTaskId))?.status !== "completed"
  )
  check(
    "failed completion records a pending-completion marker",
    (await countTaskHistory(deliveryTaskId, "completion_pending")) === 1
  )
  check(
    "the warning tells the operator the operation itself succeeded",
    Boolean(injectedAttempt.message?.includes("بستن وظیفه انجام نشد")),
    injectedAttempt.message
  )

  const deliveriesBeforeRetry = await countOrderHistory(shippedOrderId)

  await db.run(sql.raw(`DROP TRIGGER task_integrity_block_completion`))

  const retryAttempt = await business.runTaskBusinessOperation(
    superUser,
    deliveryTaskId,
    {}
  )

  check(
    "retry completes the task without repeating the operation",
    retryAttempt.success === true &&
      (await taskRow(deliveryTaskId))?.status === "completed",
    retryAttempt.message
  )
  check(
    "retry reports that the operation was already recorded",
    Boolean(retryAttempt.message?.includes("قبلاً ثبت شده")),
    retryAttempt.message
  )
  check(
    "retry does not write a second order status history row",
    (await countOrderHistory(shippedOrderId)) === deliveriesBeforeRetry,
    `${deliveriesBeforeRetry} → ${await countOrderHistory(shippedOrderId)}`
  )
  check(
    "retry clears the pending marker",
    (await countTaskHistory(deliveryTaskId, "completion_pending")) === 1
  )

  const deliveredHistory = await latestTaskHistory(deliveryTaskId)
  const deliveredMetadata = parseMetadata(deliveredHistory?.metadata ?? null)

  check(
    "recovered completion records the delivery rule and the order",
    deliveredHistory?.eventType === "completed" &&
      deliveredMetadata.rule === "order.delivered" &&
      deliveredMetadata.entityType === "order" &&
      deliveredMetadata.entityId === shippedOrderId,
    JSON.stringify(deliveredMetadata)
  )

  /* ==================================================================
     5. LIST VISIBILITY MATCHES DETAIL AUTHORIZATION
     ================================================================== */

  const unassignedTitle = `test-visibility-unassigned-${stamp}`
  const roleAssignedTitle = `test-visibility-role-${stamp}`
  const foreignTitle = `test-visibility-foreign-${stamp}`

  const unassignedTaskId = await createTask({
    type: "custom",
    title: unassignedTitle,
    dedupeKey: `test:integrity:vis-unassigned:${stamp}`,
  })

  const roleAssignedTaskId = customerSupportRole
    ? await createTask({
        type: "custom",
        title: roleAssignedTitle,
        assignedRoleId: customerSupportRole.id,
        dedupeKey: `test:integrity:vis-role:${stamp}`,
      })
    : null

  const foreignTaskId = await createTask({
    type: "custom",
    title: foreignTitle,
    assignedUserId: manager.id,
    dedupeKey: `test:integrity:vis-foreign:${stamp}`,
  })

  check(
    "fixtures: visibility tasks created",
    unassignedTaskId !== null &&
      roleAssignedTaskId !== null &&
      foreignTaskId !== null
  )

  const manageOnly = makeUser({
    id: 960_101,
    permissions: ["tasks.view", "tasks.manage"],
  })
  const assignOnly = makeUser({
    id: 960_102,
    permissions: ["tasks.view", "tasks.assign"],
  })
  const viewOnly = makeUser({ id: 960_103, permissions: ["tasks.view"] })
  const supportRoleMember = makeUser({
    id: 960_104,
    permissions: ["tasks.view", "tasks.manage"],
    roleKeys: ["customer_support"],
  })

  async function listIds(user: ReturnType<typeof makeUser>, search: string) {
    const result = await tasksService.getTasks(user, {
      status: "all",
      search,
      pageSize: 50,
    })
    return result.items.map((item) => item.id)
  }

  if (unassignedTaskId) {
    check(
      "tasks.manage holder sees an unassigned task in the list",
      (await listIds(manageOnly, unassignedTitle)).includes(unassignedTaskId)
    )
    check(
      "tasks.manage holder can open the unassigned task detail",
      (await tasksService.getTaskDetail(manageOnly, unassignedTaskId)) !== null
    )
    check(
      "tasks.assign holder sees an unassigned task in the list",
      (await listIds(assignOnly, unassignedTitle)).includes(unassignedTaskId)
    )
    check(
      "tasks.assign holder can open the unassigned task detail",
      (await tasksService.getTaskDetail(assignOnly, unassignedTaskId)) !== null
    )
    check(
      "view-only user does not see an unassigned task in the list",
      !(await listIds(viewOnly, unassignedTitle)).includes(unassignedTaskId)
    )
    check(
      "view-only user cannot open an unassigned task detail",
      (await tasksService.getTaskDetail(viewOnly, unassignedTaskId)) === null
    )
  }

  if (roleAssignedTaskId) {
    check(
      "member of the assigned role sees the role task in the list",
      (await listIds(supportRoleMember, roleAssignedTitle)).includes(
        roleAssignedTaskId
      )
    )
    check(
      "member of the assigned role can open the role task detail",
      (await tasksService.getTaskDetail(supportRoleMember, roleAssignedTaskId)) !==
        null
    )
    check(
      "manager without the assigned role does not see the role task",
      !(await listIds(manageOnly, roleAssignedTitle)).includes(
        roleAssignedTaskId
      )
    )
    check(
      "manager without the assigned role cannot open the role task detail",
      (await tasksService.getTaskDetail(manageOnly, roleAssignedTaskId)) ===
        null
    )
  }

  if (foreignTaskId) {
    check(
      "task assigned to another user is hidden from the list",
      !(await listIds(manageOnly, foreignTitle)).includes(foreignTaskId)
    )
    check(
      "task assigned to another user is hidden from the detail page",
      (await tasksService.getTaskDetail(manageOnly, foreignTaskId)) === null
    )
  }

  /* ==================================================================
     6. NOTES ARE PRESERVED
     ================================================================== */

  const noteTaskId = await createTask({
    type: "custom",
    title: `test-notes-${stamp}`,
    notes: "یادداشت اولیه",
    dedupeKey: `test:integrity:notes:${stamp}`,
  })

  check("fixture: notes task created", noteTaskId !== null)

  if (noteTaskId) {
    const statusChange = await tasksService.updateTaskStatus(
      support,
      noteTaskId,
      "in_progress",
      "دلیل تغییر وضعیت"
    )

    check(
      "status change with a reason succeeds",
      statusChange.success,
      statusChange.message
    )
    check(
      "status-change reason does not overwrite task notes",
      (await taskRow(noteTaskId))?.notes === "یادداشت اولیه",
      (await taskRow(noteTaskId))?.notes
    )

    const historyAfterStatus = await latestTaskHistory(noteTaskId)
    check(
      "status-change reason is kept in task history",
      historyAfterStatus?.note === "دلیل تغییر وضعیت",
      historyAfterStatus?.note
    )

    const firstNote = await tasksService.addTaskNote(
      support,
      noteTaskId,
      "یادداشت دوم"
    )

    check("adding a note succeeds", firstNote.success, firstNote.message)
    check(
      "adding a note appends instead of replacing existing notes",
      (await taskRow(noteTaskId))?.notes === "یادداشت اولیه\nیادداشت دوم",
      (await taskRow(noteTaskId))?.notes
    )

    await tasksService.addTaskNote(support, noteTaskId, "یادداشت سوم")
    check(
      "a second note keeps the earlier notes in order",
      (await taskRow(noteTaskId))?.notes ===
        "یادداشت اولیه\nیادداشت دوم\nیادداشت سوم",
      (await taskRow(noteTaskId))?.notes
    )
  }

  /* ==================================================================
     7. START / RELEASE PERMISSION COMBINATIONS
     ================================================================== */

  const roleStartTaskId = customerSupportRole
    ? await createTask({
        type: "custom",
        title: `test-start-role-${stamp}`,
        assignedRoleId: customerSupportRole.id,
        dedupeKey: `test:integrity:start-role:${stamp}`,
      })
    : null

  check("fixture: role start task created", roleStartTaskId !== null)

  if (roleStartTaskId) {
    const assignOnlyStart = await tasksService.startTask(
      assignOnly,
      roleStartTaskId
    )

    check(
      "tasks.assign alone cannot start a task (action/service aligned)",
      assignOnlyStart.success === false,
      assignOnlyStart.message
    )

    const roleMemberStart = await tasksService.startTask(
      support,
      roleStartTaskId
    )

    check(
      "role member with tasks.manage can start a role task",
      roleMemberStart.success,
      roleMemberStart.message
    )
    check(
      "starting a role task assigns it to the actor",
      (await db
        .select({ assignedUserId: schema.tasks.assignedUserId })
        .from(schema.tasks)
        .where(eq(schema.tasks.id, roleStartTaskId))
        .then((rows) => rows[0]?.assignedUserId)) === support.id
    )

    const selfRelease = await tasksService.releaseTask(support, roleStartTaskId)
    check(
      "self-release with tasks.manage succeeds",
      selfRelease.success,
      selfRelease.message
    )
  }

  const foreignRoleTaskId = customerSupportRole
    ? await createTask({
        type: "custom",
        title: `test-start-foreign-${stamp}`,
        assignedUserId: manager.id,
        assignedRoleId: customerSupportRole.id,
        dedupeKey: `test:integrity:start-foreign:${stamp}`,
      })
    : null

  check("fixture: foreign-assigned role task created", foreignRoleTaskId !== null)

  if (foreignRoleTaskId) {
    const outsiderStart = await tasksService.startTask(
      support,
      foreignRoleTaskId
    )

    check(
      "visible task assigned to another user cannot be started without takeover",
      outsiderStart.success === false,
      outsiderStart.message
    )

    const managerTakeover = await tasksService.startTask(
      manager,
      foreignRoleTaskId
    )

    check(
      "tasks.manage_all holder can take the task over",
      managerTakeover.success,
      managerTakeover.message
    )
  }

  const unreachableRoleTaskId = customerSupportRole
    ? await createTask({
        type: "custom",
        title: `test-start-unreachable-${stamp}`,
        assignedRoleId: customerSupportRole.id,
        dedupeKey: `test:integrity:start-unreachable:${stamp}`,
      })
    : null

  check("fixture: unreachable role task created", unreachableRoleTaskId !== null)

  if (unreachableRoleTaskId) {
    const nonMember = makeUser({
      id: 960_105,
      permissions: ["tasks.view", "tasks.manage"],
    })

    const nonMemberStart = await tasksService.startTask(
      nonMember,
      unreachableRoleTaskId
    )

    check(
      "tasks.manage without the assigned role cannot start the task",
      nonMemberStart.success === false,
      nonMemberStart.message
    )
  }

  const releaseForeignTaskId = await createTask({
    type: "custom",
    title: `test-release-foreign-${stamp}`,
    assignedUserId: manager.id,
    dedupeKey: `test:integrity:release-foreign:${stamp}`,
  })

  check("fixture: release foreign task created", releaseForeignTaskId !== null)

  if (releaseForeignTaskId) {
    const manageOnlyRelease = await tasksService.releaseTask(
      support,
      releaseForeignTaskId
    )

    check(
      "tasks.manage alone cannot release another user's assignment",
      manageOnlyRelease.success === false,
      manageOnlyRelease.message
    )

    /*
     * A real account is required because task_history.actor_id is a foreign
     * key. The role grants only tasks.unassign, so this proves the permission
     * that actually authorizes releasing someone else's assignment.
     */
    const [unassignRole] = await db
      .insert(schema.roles)
      .values({
        key: `test_unassign_${stamp}`,
        name: "نقش تست لغو مسئولیت",
        description: "test-only role for release authorization",
        isSystem: false,
        isSuperAdmin: false,
      })
      .returning({ id: schema.roles.id })

    const unassignPermission = await db
      .select({ id: schema.permissions.id })
      .from(schema.permissions)
      .where(eq(schema.permissions.key, "tasks.unassign"))
      .limit(1)
      .then((rows) => rows[0] ?? null)

    if (unassignRole && unassignPermission) {
      await db.insert(schema.rolePermissions).values({
        roleId: unassignRole.id,
        permissionId: unassignPermission.id,
      })
    }

    const [unassignAccount] = await db
      .insert(schema.users)
      .values({
        name: "کاربر لغو مسئولیت تست",
        email: `test-unassign-${stamp}@example.test`,
        passwordHash: "test-only",
        role: "admin",
        isActive: true,
      })
      .returning({ id: schema.users.id })

    check("fixture: unassign-only account created", Boolean(unassignAccount?.id))

    if (unassignAccount && unassignRole) {
      await db.insert(schema.userRoles).values({
        userId: unassignAccount.id,
        roleId: unassignRole.id,
        isActive: true,
      })
    }

    const unassignUser = unassignAccount
      ? await authRepo.findUserById(unassignAccount.id)
      : null

    const unassignOnly = unassignUser ??
      makeUser({
        id: unassignAccount?.id ?? 960_106,
        permissions: ["tasks.view", "tasks.unassign"],
      })

    check(
      "fixture: unassign-only actor holds tasks.unassign but not tasks.manage",
      unassignOnly.permissions.includes("tasks.unassign") &&
        !unassignOnly.permissions.includes("tasks.manage"),
      JSON.stringify(unassignOnly.permissions)
    )

    let unassignReleaseSucceeded = false
    let unassignReleaseMessage = ""

    try {
      const unassignRelease = await tasksService.releaseTask(
        unassignOnly,
        releaseForeignTaskId
      )
      unassignReleaseSucceeded = unassignRelease.success
      unassignReleaseMessage = unassignRelease.message ?? ""
    } catch (error) {
      unassignReleaseMessage = String(error)
    }

    check(
      "tasks.unassign can release another user's assignment",
      unassignReleaseSucceeded,
      unassignReleaseMessage
    )
  }

  const selfReleaseTaskId = await createTask({
    type: "custom",
    title: `test-release-self-analyst-${stamp}`,
    assignedUserId: analyst.id,
    dedupeKey: `test:integrity:release-self:${stamp}`,
  })

  check("fixture: analyst self-release task created", selfReleaseTaskId !== null)

  if (selfReleaseTaskId) {
    const analystRelease = await tasksService.releaseTask(
      analyst,
      selfReleaseTaskId
    )

    check(
      "self-release without tasks.manage is rejected",
      analystRelease.success === false,
      analystRelease.message
    )
  }

  if (unassignedTaskId) {
    const noAssigneeRelease = await tasksService.releaseTask(
      support,
      unassignedTaskId
    )

    check(
      "releasing a task with no assignee is rejected",
      noAssigneeRelease.success === false,
      noAssigneeRelease.message
    )
  }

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
