import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-reconciliation-test.db")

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
  const { and, eq, inArray, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const tasksService = await import("@/app/feature/tasks/service")
  const events = await import("@/app/feature/tasks/events")
  const reconciliation = await import("@/app/feature/tasks/reconciliation")
  const { getOperationsDashboard } = await import(
    "@/app/feature/dashboard/service"
  )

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
    id: number
    name: string
    roleKeys: string[]
    permissions: string[]
    isSuperAdmin?: boolean
  }) {
    const roles = input.roleKeys
      .map((key) => roleByKey.get(key))
      .filter((role): role is NonNullable<typeof role> => Boolean(role))
      .map((role) => ({
        id: role.id,
        key: role.key,
        name: role.name,
        isSuperAdmin: Boolean(role.isSuperAdmin),
      }))

    return {
      id: input.id,
      name: input.name,
      email: `reconcile-test-${input.id}@example.com`,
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

  const fulfillmentUser = makeUser({
    id: 930_101,
    name: "کارمند آماده‌سازی تست",
    roleKeys: ["fulfillment_staff"],
    permissions: ["tasks.view", "tasks.manage", "tasks.assign"],
  })

  const supportUser = makeUser({
    id: 930_102,
    name: "پشتیبان تست",
    roleKeys: ["customer_support"],
    permissions: ["tasks.view", "tasks.manage"],
  })

  async function taskRowByDedupe(key: string) {
    return db
      .select({
        id: schema.tasks.id,
        status: schema.tasks.status,
        assignedUserId: schema.tasks.assignedUserId,
        assignedRoleId: schema.tasks.assignedRoleId,
      })
      .from(schema.tasks)
      .where(eq(schema.tasks.dedupeKey, key))
      .limit(1)
      .then((rows) => rows[0] ?? null)
  }

  async function taskHistoryCount(taskId: number, eventType: string) {
    return db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.taskHistory)
      .where(
        and(
          eq(schema.taskHistory.taskId, taskId),
          eq(schema.taskHistory.eventType, eventType)
        )
      )
      .then((rows) => Number(rows[0]?.total ?? 0))
  }

  async function openTaskCountForOrder(orderId: number) {
    return db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.tasks)
      .where(
        and(
          eq(schema.tasks.relatedType, "order"),
          eq(schema.tasks.relatedId, orderId),
          inArray(schema.tasks.status, ["pending", "in_progress", "waiting"]),
          inArray(schema.tasks.type, [
            "order_fulfillment",
            "courier_assignment",
            "courier_delivery",
          ])
        )
      )
      .then((rows) => Number(rows[0]?.total ?? 0))
  }

  /* ---------------- fixture: a legacy fulfilled order without tasks ---------------- */

  const target = await db
    .select({
      orderId: schema.orders.id,
      orderStatus: schema.orders.status,
      paymentMethod: schema.orders.paymentMethod,
      fulfillmentId: schema.fulfillments.id,
      fulfillmentStatus: schema.fulfillments.status,
    })
    .from(schema.orders)
    .innerJoin(
      schema.fulfillments,
      eq(schema.fulfillments.orderId, schema.orders.id)
    )
    .where(
      and(
        inArray(schema.orders.status, ["paid", "processing"]),
        eq(schema.fulfillments.status, "pending_review")
      )
    )
    .limit(1)
    .then((rows) => rows[0])

  check("legacy order fixture exists", Boolean(target))
  if (!target) throw new Error("fixture order missing")

  const prepKey = `order:${target.orderId}:fulfillment`
  const courierKey = `order:${target.orderId}:courier_assignment`
  const deliveryKey = `order:${target.orderId}:delivery`
  const codKey = `order:${target.orderId}:cod_collection`

  /*
   * Simulate the pre-synchronisation state on the disposable copy by removing
   * any task rows for this order. task_history cascades from tasks.
   */
  await db
    .delete(schema.tasks)
    .where(
      inArray(schema.tasks.dedupeKey, [
        prepKey,
        courierKey,
        deliveryKey,
        codKey,
      ])
    )

  const missingBefore = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
    .where(inArray(schema.tasks.dedupeKey, [prepKey, courierKey]))
    .then((rows) => Number(rows[0]?.total ?? 0))

  check("fixture order has no fulfillment tasks", missingBefore === 0)

  const fulfillmentRole = roleByKey.get("fulfillment_staff")
  check("fulfillment_staff role exists", Boolean(fulfillmentRole))

  const beforeCounts = await tasksService.getTaskCounts(superUser)

  /* ---------------- 1. missing task creation ---------------- */

  const firstRun = reconciliation.reconcileFulfillmentTasks()
  const createdTotal =
    firstRun.created.preparationTasks +
    firstRun.created.courierAssignmentTasks +
    firstRun.created.deliveryTasks +
    firstRun.created.codCollectionTasks +
    firstRun.created.failedDeliveryTasks +
    firstRun.created.exceptionTasks

  check("reconciliation reports missing work before writing", createdTotal > 0, JSON.stringify(firstRun.before))
  check("reconciliation actually creates tasks", createdTotal > 0, JSON.stringify(firstRun.created))

  const prepTask = await taskRowByDedupe(prepKey)
  const courierTask = await taskRowByDedupe(courierKey)

  check("missing preparation task is created", Boolean(prepTask))
  check("missing courier assignment task is created", Boolean(courierTask))
  check(
    "created tasks belong to the fulfillment role",
    Boolean(fulfillmentRole) &&
      prepTask?.assignedRoleId === fulfillmentRole?.id &&
      courierTask?.assignedRoleId === fulfillmentRole?.id
  )
  check(
    "created tasks record creation history",
    prepTask ? (await taskHistoryCount(prepTask.id, "created")) === 1 : false
  )

  const afterBackfillCounts = await tasksService.getTaskCounts(superUser)
  const dashboardAfterBackfill = await getOperationsDashboard(superUser)
  const backfillFulfillmentGroup = dashboardAfterBackfill.taskGroups.find(
    (group) => group.key === "fulfillment"
  )

  /* ---------------- 2. repeated reconciliation is a no-op ---------------- */

  const secondRun = reconciliation.reconcileFulfillmentTasks()
  const secondCreatedTotal =
    secondRun.created.preparationTasks +
    secondRun.created.courierAssignmentTasks +
    secondRun.created.deliveryTasks +
    secondRun.created.codCollectionTasks +
    secondRun.created.failedDeliveryTasks +
    secondRun.created.exceptionTasks

  check("second reconciliation creates nothing", secondCreatedTotal === 0, JSON.stringify(secondRun.created))

  const prepRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
    .where(eq(schema.tasks.dedupeKey, prepKey))
    .then((rows) => Number(rows[0]?.total ?? 0))

  check("reconciliation does not duplicate tasks", prepRows === 1, `found ${prepRows}`)

  /* ---------------- 3. authorized vs unauthorized visibility ---------------- */

  check(
    "authorized role can see the fulfillment task",
    Boolean(prepTask) && (await tasksService.getTaskDetail(fulfillmentUser, prepTask!.id)) !== null
  )
  check(
    "unauthorized role cannot see the fulfillment task",
    Boolean(prepTask) && (await tasksService.getTaskDetail(supportUser, prepTask!.id)) === null
  )

  const unauthorizedClaim = prepTask
    ? await tasksService.startTask(supportUser, prepTask.id)
    : { success: true }

  check(
    "unauthorized role cannot claim the fulfillment task",
    !unauthorizedClaim.success
  )

  /* ---------------- 4. assignment transfer preserves role + history ---------------- */

  const activeStaff = await db
    .select({ id: schema.staffProfiles.userId })
    .from(schema.staffProfiles)
    .innerJoin(schema.users, eq(schema.users.id, schema.staffProfiles.userId))
    .where(
      and(
        eq(schema.staffProfiles.isActive, true),
        eq(schema.users.isActive, true)
      )
    )
    .limit(1)
    .then((rows) => rows[0])

  check("active staff prerequisite exists", Boolean(activeStaff))
  if (!activeStaff || !prepTask) throw new Error("staff fixture missing")

  await db.transaction((tx) =>
    events.onFulfillmentAssignedTx(tx, {
      fulfillmentId: target.fulfillmentId,
      orderId: target.orderId,
      status: "assigned",
      assignedUserId: activeStaff.id,
      courierId: null,
      actorId: superUser.id,
    })
  )

  const assignedPrep = await taskRowByDedupe(prepKey)
  check(
    "assignment transfers the existing task to the actual assignee",
    assignedPrep?.assignedUserId === activeStaff.id
  )
  check(
    "assignment preserves the organizational role",
    assignedPrep?.assignedRoleId === fulfillmentRole?.id
  )
  check(
    "assignment records reassignment history",
    assignedPrep
      ? (await taskHistoryCount(assignedPrep.id, "reassigned")) >= 1
      : false
  )

  /* ---------------- 5. real completion closes task + creates next ---------------- */

  const paymentMethod =
    target.paymentMethod === "online" ? ("online" as const) : ("cod" as const)

  await db.transaction((tx) =>
    events.onOrderShippedTx(tx, {
      orderId: target.orderId,
      actorId: superUser.id,
      paymentMethod,
    })
  )

  const completedPrep = await taskRowByDedupe(prepKey)
  const deliveryTask = await taskRowByDedupe(deliveryKey)

  check("real shipment completes the preparation task", completedPrep?.status === "completed")
  check("real shipment creates the next delivery task", Boolean(deliveryTask))
  check(
    "preparation completion is recorded once",
    completedPrep ? (await taskHistoryCount(completedPrep.id, "completed")) === 1 : false
  )

  await db.transaction((tx) =>
    events.onOrderShippedTx(tx, {
      orderId: target.orderId,
      actorId: superUser.id,
      paymentMethod,
    })
  )

  const deliveryRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
    .where(eq(schema.tasks.dedupeKey, deliveryKey))
    .then((rows) => Number(rows[0]?.total ?? 0))

  check("repeated shipment event does not duplicate the next task", deliveryRows === 1, `found ${deliveryRows}`)
  check(
    "repeated shipment event does not duplicate completion history",
    completedPrep ? (await taskHistoryCount(completedPrep.id, "completed")) === 1 : false
  )

  /* ---------------- 6. completed order keeps no open fulfillment task ---------------- */

  await db.transaction((tx) =>
    events.onOrderDeliveredTx(tx, { orderId: target.orderId, actorId: superUser.id })
  )
  await db.transaction((tx) =>
    events.onOrderDeliveredTx(tx, { orderId: target.orderId, actorId: superUser.id })
  )

  if (paymentMethod === "cod") {
    const codTask = await taskRowByDedupe(codKey)
    check("COD shipment created the collection task", Boolean(codTask))
  }

  const openAfterDelivery = await openTaskCountForOrder(target.orderId)
  check(
    "delivered order keeps no open fulfillment or delivery task",
    openAfterDelivery === 0,
    `open=${openAfterDelivery}`
  )

  /* ---------------- 7. counts stay in sync ---------------- */

  check(
    "task bar open count reflects the backfilled tasks",
    afterBackfillCounts.open === beforeCounts.open + createdTotal,
    `before=${beforeCounts.open} after=${afterBackfillCounts.open} created=${createdTotal}`
  )

  check(
    "dashboard fulfillment group has a positive count",
    Boolean(backfillFulfillmentGroup && backfillFulfillmentGroup.total > 0),
    JSON.stringify(backfillFulfillmentGroup)
  )
  check(
    "dashboard fulfillment group exposes matching items",
    Boolean(backfillFulfillmentGroup && backfillFulfillmentGroup.items.length > 0)
  )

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

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => {
    try {
      fs.unlinkSync(testDb)
    } catch {
      /* ignore cleanup failure */
    }
  })
