import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-phase3-test.db")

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
  const { and, eq, isNull, gte, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const defaults = await import("@/app/feature/rbac/defaults")
  const notifications = await import("@/app/feature/notifications/service")
  const tasksRepo = await import("@/app/feature/tasks/repository")
  const tasksService = await import("@/app/feature/tasks/service")
  const events = await import("@/app/feature/tasks/events")
  const dashboard = await import("@/app/feature/dashboard/service")
  const orderRepo = await import("@/app/feature/order/customer-repository")

  const superUser = await authRepo.findUserById(1)
  check("super admin prerequisite exists", Boolean(superUser?.isSuperAdmin))
  if (!superUser) throw new Error("super admin missing")

  const customer = await db
    .select({ id: schema.users.id, name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.role, "user"))
    .limit(1)
    .then((rows) => rows[0])

  check("customer prerequisite exists", Boolean(customer))
  if (!customer) throw new Error("customer missing")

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
  const roleById = new Map(roleRows.map((role) => [role.id, role]))

  function makeUser(
    input: {
      id?: number
      name?: string
      isSuperAdmin?: boolean
      roleKeys?: string[]
      roleIds?: number[]
      permissions: string[]
    }
  ) {
    const roles = [
      ...(input.roleKeys ?? [])
        .map((key) => roleByKey.get(key))
        .filter((role): role is NonNullable<typeof role> => Boolean(role)),
      ...(input.roleIds ?? [])
        .map((id) => roleById.get(id))
        .filter((role): role is NonNullable<typeof role> => Boolean(role)),
    ]
      .filter(
        (role, index, all) =>
          all.findIndex((candidate) => candidate.id === role.id) === index
      )
      .map((role) => ({
        id: role.id,
        key: role.key,
        name: role.name,
        isSuperAdmin: Boolean(role.isSuperAdmin),
      }))

    return {
      id: input.id ?? 900_000,
      name: input.name ?? "کاربر تست",
      email: `test-${input.id ?? 900_000}@example.com`,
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

  function defaultUser(role: (typeof defaults.DEFAULT_ROLES)[number], index: number) {
    const dbRole = roleByKey.get(role.key)
    return makeUser({
      id: 910_000 + index,
      name: role.name,
      isSuperAdmin: role.isSuperAdmin,
      roleIds: dbRole ? [dbRole.id] : [],
      permissions: role.isSuperAdmin
        ? defaults.PERMISSIONS.map((permission) => permission.key)
        : role.permissions,
    })
  }

  /* ================= SCHEMA / PERMISSIONS ================= */

  const newPermissions = await db
    .select({ key: schema.permissions.key })
    .from(schema.permissions)
    .where(sql`${schema.permissions.key} LIKE 'tasks.%' OR ${schema.permissions.key} = 'notifications.view'`)

  check(
    "new notification/task permissions exist",
    ["notifications.view", "tasks.view", "tasks.manage", "tasks.assign"].every(
      (key) => newPermissions.some((row) => row.key === key)
    )
  )

  const tasksTable = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
  check("tasks table is queryable", Number(tasksTable[0]?.total ?? 0) >= 0)

  /* ================= DASHBOARD: EVERY DEFAULT ROLE ================= */

  const dashboardByRole = new Map<string, Awaited<ReturnType<typeof dashboard.getOperationsDashboard>>>()

  for (const [index, role] of defaults.DEFAULT_ROLES.entries()) {
    const user = defaultUser(role, index)
    const has = (key: string) =>
      role.isSuperAdmin || role.permissions.includes(key)
    const view = await dashboard.getOperationsDashboard(user)
    dashboardByRole.set(role.key, view)

    check(`dashboard loads for role ${role.key}`, true)

    check(
      `dashboard sales visibility matches reports permission for ${role.key}`,
      view.showSales === has("reports.view")
    )

    const groupKeys = view.taskGroups.map((group) => group.key)
    const queueKeys = view.queues.map((queue) => queue.key)
    const metricKeys = view.metrics.map((metric) => metric.key)

    if (has("orders.view")) {
      check(
        `orders role ${role.key} receives order review group`,
        groupKeys.includes("order_review")
      )
      check(
        `orders role ${role.key} receives recent orders queue`,
        queueKeys.includes("recent-orders")
      )
      check(
        `orders role ${role.key} receives pending order metrics`,
        metricKeys.includes("pending-orders")
      )
    }

    if (has("inventory.view")) {
      check(
        `inventory role ${role.key} receives inventory group`,
        groupKeys.includes("inventory")
      )
      check(
        `inventory role ${role.key} receives low stock queue`,
        queueKeys.includes("low-stock")
      )
      check(
        `inventory role ${role.key} receives low stock metric`,
        metricKeys.includes("low-stock")
      )
    } else {
      check(
        `non-inventory role ${role.key} does not receive inventory group`,
        !groupKeys.includes("inventory")
      )
    }

    if (has("payments.view")) {
      check(
        `finance role ${role.key} receives finance group`,
        groupKeys.includes("finance")
      )
      check(
        `finance role ${role.key} receives payment issues queue`,
        queueKeys.includes("payment-issues")
      )
    } else {
      check(
        `non-finance role ${role.key} does not receive finance group`,
        !groupKeys.includes("finance")
      )
    }

    if (
      has("shipping.view") ||
      has("shipping.update_status") ||
      has("shipping.assign")
    ) {
      check(
        `shipping role ${role.key} receives courier group`,
        groupKeys.includes("courier")
      )
    }

    if (
      has("customers.view") ||
      has("messages.view") ||
      has("messages.manage")
    ) {
      check(
        `support role ${role.key} receives support group`,
        groupKeys.includes("support")
      )
    }

    if (has("tasks.view")) {
      check(
        `tasks role ${role.key} receives open task metric`,
        metricKeys.includes("open-tasks")
      )
    }

    if (has("reports.view")) {
      check(
        `reports role ${role.key} receives revenue metric`,
        metricKeys.includes("revenue")
      )
    }
  }

  const superView = dashboardByRole.get("super_admin")
  check(
    "super admin dashboard contains all operational groups",
    Boolean(superView) &&
      ["order_review", "fulfillment", "courier", "inventory", "finance", "support"].every(
        (key) => superView?.taskGroups.some((group) => group.key === key)
      )
  )

  const warehouseView = dashboardByRole.get("warehouse_staff")
  check(
    "warehouse dashboard hides finance",
    Boolean(warehouseView) &&
      !warehouseView?.taskGroups.some((group) => group.key === "finance")
  )

  const courierView = dashboardByRole.get("courier")
  check(
    "courier dashboard shows delivery work and hides inventory",
    Boolean(
      courierView &&
        courierView.taskGroups.some((group) => group.key === "courier") &&
        !courierView.taskGroups.some((group) => group.key === "inventory")
    )
  )

  const financeView = dashboardByRole.get("finance_manager")
  check(
    "finance dashboard shows finance and hides inventory/courier",
    Boolean(
      financeView &&
        financeView.taskGroups.some((group) => group.key === "finance") &&
        !financeView.taskGroups.some(
          (group) => group.key === "inventory" || group.key === "courier"
        )
    )
  )

  const supportView = dashboardByRole.get("customer_support")
  check(
    "support dashboard shows support cases",
    Boolean(
      supportView &&
        supportView.taskGroups.some((group) => group.key === "support")
    )
  )

  /* ================= DASHBOARD: CUSTOM ROLES ================= */

  const customInventoryRole = await db
    .insert(schema.roles)
    .values({
      key: `phase3_inventory_${Date.now()}`,
      name: "نقش سفارشی انبار",
      description: "custom inventory-only role",
      isSystem: false,
      isSuperAdmin: false,
    })
    .returning({ id: schema.roles.id })
    .get()

  const customShippingRole = await db
    .insert(schema.roles)
    .values({
      key: `phase3_shipping_${Date.now()}`,
      name: "نقش سفارشی ارسال",
      description: "custom shipping-only role",
      isSystem: false,
      isSuperAdmin: false,
    })
    .returning({ id: schema.roles.id })
    .get()

  const customInventoryRoleRow = {
    id: customInventoryRole.id,
    key: `phase3_inventory_${Date.now()}`,
    name: "نقش سفارشی انبار",
    isSuperAdmin: false,
  }
  const customShippingRoleRow = {
    id: customShippingRole.id,
    key: `phase3_shipping_${Date.now()}`,
    name: "نقش سفارشی ارسال",
    isSuperAdmin: false,
  }
  roleById.set(customInventoryRoleRow.id, customInventoryRoleRow)
  roleById.set(customShippingRoleRow.id, customShippingRoleRow)

  const inventoryCustomUser = makeUser({
    id: 920_001,
    name: "سفارشی انبار",
    roleIds: [customInventoryRole.id],
    permissions: [
      "dashboard.view",
      "notifications.view",
      "tasks.view",
      "inventory.view",
    ],
  })

  const shippingCustomUser = makeUser({
    id: 920_002,
    name: "سفارشی ارسال",
    roleIds: [customShippingRole.id],
    permissions: [
      "dashboard.view",
      "notifications.view",
      "tasks.view",
      "shipping.view",
    ],
  })

  const customInventoryDashboard = await dashboard.getOperationsDashboard(
    inventoryCustomUser
  )
  const customShippingDashboard = await dashboard.getOperationsDashboard(
    shippingCustomUser
  )

  check(
    "custom inventory role receives only permission-driven inventory work",
    customInventoryDashboard.taskGroups.some(
      (group) => group.key === "inventory"
    ) &&
      !customInventoryDashboard.taskGroups.some(
        (group) =>
          group.key === "finance" ||
          group.key === "courier" ||
          group.key === "support" ||
          group.key === "order_review"
      )
  )

  check(
    "custom shipping role receives courier work without inventory/finance",
    customShippingDashboard.taskGroups.some(
      (group) => group.key === "courier"
    ) &&
      !customShippingDashboard.taskGroups.some(
        (group) => group.key === "inventory" || group.key === "finance"
      )
  )

  /* ================= NOTIFICATIONS ================= */

  const stamp = Date.now()
  const directNotificationId = await notifications.createNotification({
    userId: customer.id,
    type: "system",
    title: "اعلان مالکیت",
    body: "این اعلان فقط برای مشتری تست است.",
    dedupeKey: `phase3:direct:${stamp}`,
  })

  const duplicateDirect = await notifications.createNotification({
    userId: customer.id,
    type: "system",
    title: "اعلان مالکیت تکراری",
    body: "نباید ثبت شود.",
    dedupeKey: `phase3:direct:${stamp}`,
  })

  check(
    "notification duplicate event is ignored",
    directNotificationId !== null && duplicateDirect === null
  )

  const roleNotificationId = await notifications.createNotification({
    roleId: customInventoryRole.id,
    type: "inventory.low_stock",
    title: "اعلان نقش",
    body: "این اعلان برای اعضای نقش است.",
    dedupeKey: `phase3:role:${stamp}`,
  })

  const customerUser = makeUser({
    id: customer.id,
    name: customer.name,
    roleIds: [customInventoryRole.id],
    permissions: ["notifications.view"],
  })

  const outsiderUser = makeUser({
    id: 1,
    name: "مدیر کل",
    isSuperAdmin: true,
    roleIds: [customInventoryRole.id],
    permissions: ["notifications.view"],
  })

  const customerNotifications = await notifications.getNotifications(
    customerUser,
    { status: "all", pageSize: 50 }
  )
  const outsiderNotifications = await notifications.getNotifications(
    outsiderUser,
    { status: "all", pageSize: 50 }
  )

  check(
    "direct notification is visible to its owner",
    Boolean(
      directNotificationId &&
        customerNotifications.items.some((item) => item.id === directNotificationId)
    )
  )

  check(
    "direct notification is hidden from another user",
    Boolean(
      directNotificationId &&
        !outsiderNotifications.items.some((item) => item.id === directNotificationId)
    )
  )

  check(
    "role notification is visible to role member",
    Boolean(
      roleNotificationId &&
        customerNotifications.items.some((item) => item.id === roleNotificationId)
    )
  )

  const forgedRead = directNotificationId
    ? await notifications.markNotificationRead(outsiderUser, directNotificationId)
    : false
  check("forged notification id cannot be marked read", forgedRead === false)

  const ownRead = directNotificationId
    ? await notifications.markNotificationRead(customerUser, directNotificationId)
    : false
  check("owner can mark notification read", ownRead === true)

  const roleRead = roleNotificationId
    ? await notifications.markNotificationRead(customerUser, roleNotificationId)
    : false
  check("role member can mark role notification read", roleRead === true)

  const roleReadRows = roleNotificationId
    ? await db
        .select({ id: schema.notificationReads.id })
        .from(schema.notificationReads)
        .where(
          and(
            eq(schema.notificationReads.notificationId, roleNotificationId),
            eq(schema.notificationReads.userId, customer.id)
          )
        )
    : []
  check("role broadcast read state is per user", roleReadRows.length === 1)

  const outsiderUnread = await notifications.getUnreadNotificationCount(
    outsiderUser
  )
  check(
    "role read by one member does not mark it read for others",
    outsiderUnread >= 1
  )

  /* ================= TASK LIFECYCLE ================= */

  const lifecycleKey = `phase3:lifecycle:${stamp}`
  const lifecycleTaskId = await db.transaction((tx) =>
    tasksRepo.insertTaskTx(tx, {
      type: "custom",
      title: "وظیفه چرخه عمر",
      description: "تست تغییر وضعیت",
      priority: "high",
      assignedUserId: customer.id,
      dedupeKey: lifecycleKey,
    })
  )

  check("task is created", lifecycleTaskId !== null)
  if (!lifecycleTaskId) throw new Error("lifecycle task missing")

  const duplicateTaskId = await db.transaction((tx) =>
    tasksRepo.insertTaskTx(tx, {
      type: "custom",
      title: "وظیفه تکراری",
      assignedUserId: customer.id,
      dedupeKey: lifecycleKey,
    })
  )
  check("open task dedupe prevents duplicates", duplicateTaskId === null)

  const taskManager = makeUser({
    id: customer.id,
    name: customer.name,
    roleIds: [customInventoryRole.id],
    permissions: ["tasks.view", "tasks.manage"],
  })

  const toProgress = await tasksService.updateTaskStatus(
    taskManager,
    lifecycleTaskId,
    "in_progress",
    "شروع کار"
  )
  check("task can move to in progress", toProgress.success, toProgress.message)

  const toWaiting = await tasksService.updateTaskStatus(
    taskManager,
    lifecycleTaskId,
    "waiting",
    "در انتظار پاسخ"
  )
  check("task can move to waiting", toWaiting.success, toWaiting.message)

  const toCompleted = await tasksService.updateTaskStatus(
    taskManager,
    lifecycleTaskId,
    "completed",
    "پایان کار"
  )
  check("task can be completed", toCompleted.success, toCompleted.message)

  const reopen = await tasksService.updateTaskStatus(
    taskManager,
    lifecycleTaskId,
    "pending"
  )
  check("completed task cannot be reopened", reopen.success === false)

  const history = await db
    .select({ eventType: schema.taskHistory.eventType })
    .from(schema.taskHistory)
    .where(eq(schema.taskHistory.taskId, lifecycleTaskId))
  check(
    "task history records creation and all transitions",
    ["created", "status_changed", "completed"].every((type) =>
      history.some((row) => row.eventType === type)
    )
  )

  const otherRoleTaskId = await db.transaction((tx) =>
    tasksRepo.insertTaskTx(tx, {
      type: "custom",
      title: "وظیفه نقش دیگر",
      assignedRoleId: customShippingRole.id,
      dedupeKey: `phase3:other:${stamp}`,
    })
  )

  const hiddenDetail = otherRoleTaskId
    ? await tasksService.getTaskDetail(taskManager, otherRoleTaskId)
    : null
  check("task detail is hidden from unrelated role", hiddenDetail === null)

  const unauthorizedUpdate = otherRoleTaskId
    ? await tasksService.updateTaskStatus(taskManager, otherRoleTaskId, "in_progress")
    : { success: true }
  check(
    "unrelated role cannot change task status",
    unauthorizedUpdate.success === false
  )

  const unauthorizedAssign = otherRoleTaskId
    ? await tasksService.assignTask(taskManager, {
        taskId: otherRoleTaskId,
        assignedUserId: customer.id,
        assignedRoleId: null,
      })
    : { success: true }
  check(
    "task assignment requires assign permission",
    unauthorizedAssign.success === false
  )

  const reassigned = otherRoleTaskId
    ? await tasksService.assignTask(superUser, {
        taskId: otherRoleTaskId,
        assignedUserId: superUser.id,
        assignedRoleId: null,
        note: "تخصیص تست",
      })
    : { success: false }
  check("authorized user can reassign task", reassigned.success)

  const reassignHistory = otherRoleTaskId
    ? await db
        .select({ eventType: schema.taskHistory.eventType })
        .from(schema.taskHistory)
        .where(eq(schema.taskHistory.taskId, otherRoleTaskId))
    : []
  check(
    "reassignment is recorded in history",
    reassignHistory.some((row) => row.eventType === "reassigned")
  )

  const assignmentNotification = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.userId, superUser.id),
        eq(schema.notifications.type, "task.assigned"),
        eq(schema.notifications.entityId, otherRoleTaskId ?? -1)
      )
    )
  check(
    "reassignment notifies the new assignee",
    assignmentNotification.length === 1
  )

  const noteResult = await tasksService.addTaskNote(
    taskManager,
    lifecycleTaskId,
    "یادداشت تکمیلی"
  )
  check("authorized assignee can add a note", noteResult.success)

  /* ================= TASK LIST ORDERING ================= */

  const sortMarker = `SORT-${stamp}`
  const sortSuperUser = superUser

  async function createSortTask(
    suffix: string,
    assignedUserId: number | null,
    priority: "low" | "normal" | "high" | "urgent"
  ) {
    const id = await db.transaction((tx) =>
      tasksRepo.insertTaskTx(tx, {
        type: "custom",
        title: `${sortMarker}-${suffix}`,
        priority,
        assignedUserId,
        createdBy: sortSuperUser.id,
        dedupeKey: `phase3:sort:${stamp}:${suffix}`,
      })
    )
    if (!id) throw new Error(`sort task ${suffix} missing`)
    return id
  }

  const mineOpenA = await createSortTask("mine-open-a", sortSuperUser.id, "urgent")
  const mineOpenB = await createSortTask("mine-open-b", sortSuperUser.id, "high")
  const otherOpenA = await createSortTask("other-open-a", customer.id, "normal")
  const otherOpenB = await createSortTask("other-open-b", null, "low")
  const completedTask = await createSortTask("completed", sortSuperUser.id, "urgent")
  const cancelledTask = await createSortTask("cancelled", sortSuperUser.id, "urgent")

  const completeSortTask = tasksRepo.updateTaskStatusRepository(
    completedTask,
    "completed",
    sortSuperUser.id
  )
  const cancelSortTask = tasksRepo.updateTaskStatusRepository(
    cancelledTask,
    "cancelled",
    sortSuperUser.id
  )
  check(
    "sorting fixture can close open tasks",
    completeSortTask.success && cancelSortTask.success
  )

  async function collectSortedTasks(user: typeof sortSuperUser, pageSize: number) {
    const first = await tasksService.getTasks(user, {
      search: sortMarker,
      status: "all",
      page: 1,
      pageSize,
    })
    const items = [...first.items]
    for (let page = 2; page <= first.pageCount; page += 1) {
      const next = await tasksService.getTasks(user, {
        search: sortMarker,
        status: "all",
        page,
        pageSize,
      })
      items.push(...next.items)
    }
    return { first, items }
  }

  function sortTier(item: { assignedUserId: number | null; status: string }) {
    if (item.status === "completed" || item.status === "cancelled") return 2
    return item.assignedUserId === sortSuperUser.id ? 0 : 1
  }

  const pagedSort = await collectSortedTasks(sortSuperUser, 2)
  const pagedTiers = pagedSort.items.map(sortTier)

  check(
    "open tasks assigned to the current user appear first on page one",
    pagedSort.first.items.length === 2 &&
      pagedSort.first.items.every(
        (item) =>
          item.assignedUserId === sortSuperUser.id &&
          ["pending", "in_progress", "waiting"].includes(item.status)
      ),
    pagedSort.first.items
      .map((item) => `${item.title}:${item.status}:${item.assignedUserId}`)
      .join(", ")
  )

  check(
    "other open tasks follow the current user's tasks",
    pagedTiers.every((tier, index) => index === 0 || tier >= pagedTiers[index - 1])
  )

  check(
    "completed and cancelled tasks sort last",
    pagedSort.items.length === 6 &&
      pagedTiers.slice(0, 4).every((tier) => tier <= 1) &&
      pagedTiers.slice(4).every((tier) => tier === 2),
    pagedTiers.join(",")
  )

  check(
    "tier ordering stays consistent across pagination",
    pagedSort.first.pageCount === 3 &&
      pagedTiers.join(",") === "0,0,1,1,2,2",
    `pages=${pagedSort.first.pageCount} tiers=${pagedTiers.join(",")}`
  )

  const openFilter = await tasksService.getTasks(sortSuperUser, {
    search: sortMarker,
    status: "open",
    pageSize: 50,
  })
  const closedFilter = await tasksService.getTasks(sortSuperUser, {
    search: sortMarker,
    status: "completed",
    pageSize: 50,
  })
  check(
    "status filters still constrain the sorted list",
    openFilter.items.length === 4 &&
      openFilter.items.every((item) =>
        ["pending", "in_progress", "waiting"].includes(item.status)
      ) &&
      closedFilter.items.length === 1 &&
      closedFilter.items[0]?.id === completedTask
  )

  const restrictedSort = await tasksService.getTasks(taskManager, {
    search: sortMarker,
    status: "all",
    pageSize: 50,
  })
  check(
    "task visibility permissions still apply to the sorted query",
    restrictedSort.items.length === 1 &&
      restrictedSort.items.every((item) => item.assignedUserId === customer.id),
    restrictedSort.items
      .map((item) => `${item.title}:${item.assignedUserId}`)
      .join(", ")
  )

  // Completing a task moves it out of the top tier on the next query.
  tasksRepo.updateTaskStatusRepository(mineOpenB, "completed", sortSuperUser.id)
  const afterComplete = await tasksService.getTasks(sortSuperUser, {
    search: sortMarker,
    status: "all",
    pageSize: 50,
  })
  const completedIndex = afterComplete.items.findIndex(
    (item) => item.id === mineOpenB
  )
  const otherOpenIndex = afterComplete.items.findIndex(
    (item) => item.id === otherOpenA
  )
  check(
    "completing a task moves it behind remaining open tasks",
    afterComplete.items[0]?.id === mineOpenA &&
      completedIndex > otherOpenIndex &&
      completedIndex >= afterComplete.items.length - 2,
    `completed=${completedIndex} otherOpen=${otherOpenIndex}`
  )

  // Reassigning an open task to the current user promotes it into the top tier.
  const promoteResult = await tasksService.assignTask(sortSuperUser, {
    taskId: otherOpenA,
    assignedUserId: sortSuperUser.id,
    assignedRoleId: null,
    note: "تست مرتب‌سازی",
  })
  const afterAssign = await tasksService.getTasks(sortSuperUser, {
    search: sortMarker,
    status: "all",
    pageSize: 50,
  })
  const promotedIndex = afterAssign.items.findIndex(
    (item) => item.id === otherOpenA
  )
  const unassignedOpenIndex = afterAssign.items.findIndex(
    (item) => item.id === otherOpenB
  )
  check(
    "reassigning an open task promotes it above other open tasks",
    promoteResult.success &&
      promotedIndex >= 0 &&
      promotedIndex < unassignedOpenIndex &&
      sortTier(afterAssign.items[promotedIndex]) === 0,
    `promoted=${promotedIndex} otherOpen=${unassignedOpenIndex} success=${promoteResult.success} message=${promoteResult.message}`
  )

  /* ================= AUTOMATIC TASK GENERATION ================= */

  const product = await db
    .select({
      id: schema.products.id,
      name: schema.products.name,
      price: schema.products.price,
      stock: schema.products.stock,
    })
    .from(schema.products)
    .where(
      and(
        eq(schema.products.status, "active"),
        isNull(schema.products.deletedAt),
        gte(schema.products.stock, 2)
      )
    )
    .limit(1)
    .then((rows) => rows[0])

  check("active product prerequisite exists", Boolean(product))
  if (!product) throw new Error("product missing")

  const address = await db
    .select({
      id: schema.addresses.id,
      city: schema.addresses.city,
      street: schema.addresses.street,
      postalCode: schema.addresses.postalCode,
    })
    .from(schema.addresses)
    .where(eq(schema.addresses.userId, customer.id))
    .limit(1)
    .then((rows) => rows[0])

  const addressRow =
    address ??
    (await db
      .insert(schema.addresses)
      .values({
        userId: customer.id,
        city: "تهران",
        street: "خیابان تست",
        postalCode: "1234567890",
        isDefault: true,
      })
      .returning({
        id: schema.addresses.id,
        city: schema.addresses.city,
        street: schema.addresses.street,
        postalCode: schema.addresses.postalCode,
      })
      .get())

  const createdOrder = orderRepo.createOrderFromCartRepository(
    customer.id,
    addressRow,
    [{ productId: product.id, variantId: null, quantity: 1, unitPrice: product.price }],
    { method: "cod" }
  )

  check("order creation succeeds for event test", createdOrder.success)
  if (!createdOrder.success) throw new Error(createdOrder.message)

  const orderId = createdOrder.orderId

  async function taskCountByDedupe(key: string) {
    return db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.tasks)
      .where(eq(schema.tasks.dedupeKey, key))
      .then((rows) => Number(rows[0]?.total ?? 0))
  }

  async function taskStatusByDedupe(key: string) {
    return db
      .select({ status: schema.tasks.status })
      .from(schema.tasks)
      .where(eq(schema.tasks.dedupeKey, key))
      .then((rows) => rows[0]?.status ?? null)
  }

  check(
    "new order automatically creates one review task",
    (await taskCountByDedupe(`order:${orderId}:review`)) === 1
  )
  check(
    "new order review task is assigned to admin role",
    (await db
      .select({ roleId: schema.tasks.assignedRoleId })
      .from(schema.tasks)
      .where(eq(schema.tasks.dedupeKey, `order:${orderId}:review`))
      .then((rows) => rows[0]?.roleId)) === roleByKey.get("admin_manager")?.id
  )

  await db.transaction((tx) =>
    events.onOrderCreatedTx(tx, {
      orderId,
      customerName: customer.name,
      total: createdOrder.total,
      itemCount: 1,
      productIds: [product.id],
    })
  )
  check(
    "order created event is idempotent while task is open",
    (await taskCountByDedupe(`order:${orderId}:review`)) === 1
  )

  const orderNotification = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.entityType, "order"),
        eq(schema.notifications.entityId, orderId),
        eq(schema.notifications.type, "order.created")
      )
    )
  check(
    "new order event creates exactly one notification",
    orderNotification.length === 1
  )

  await db.transaction((tx) =>
    events.onOrderConfirmedTx(tx, { orderId, actorId: 1, eventType: "order.paid" })
  )
  check(
    "confirmed order creates fulfillment task",
    (await taskCountByDedupe(`order:${orderId}:fulfillment`)) === 1
  )
  check(
    "confirmed order creates courier assignment task",
    (await taskCountByDedupe(`order:${orderId}:courier_assignment`)) === 1
  )
  check(
    "confirmed order completes review task",
    (await taskStatusByDedupe(`order:${orderId}:review`)) === "completed"
  )

  await db.transaction((tx) =>
    events.onOrderConfirmedTx(tx, { orderId, actorId: 1, eventType: "order.processing" })
  )
  check(
    "repeated confirmation does not duplicate fulfillment",
    (await taskCountByDedupe(`order:${orderId}:fulfillment`)) === 1
  )

  await db.transaction((tx) =>
    events.onOrderShippedTx(tx, { orderId, actorId: 1, paymentMethod: "cod" })
  )
  check(
    "shipped order creates courier delivery task",
    (await taskCountByDedupe(`order:${orderId}:delivery`)) === 1
  )
  check(
    "shipped COD order creates finance collection task",
    (await taskCountByDedupe(`order:${orderId}:cod_collection`)) === 1
  )
  check(
    "shipping completes fulfillment task without closing courier assignment",
    (await taskStatusByDedupe(`order:${orderId}:fulfillment`)) ===
      "completed" &&
      (await taskStatusByDedupe(`order:${orderId}:courier_assignment`)) !==
        "completed"
  )

  const courier = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .innerJoin(schema.staffProfiles, eq(schema.staffProfiles.userId, schema.users.id))
    .limit(1)
    .then((rows) => rows[0])

  if (courier) {
    await db.transaction((tx) =>
      events.onFulfillmentAssignedTx(tx, {
        fulfillmentId: 1,
        orderId,
        status: "courier_assigned",
        assignedUserId: null,
        courierId: courier.id,
        actorId: 1,
      })
    )
    check(
      "actual courier assignment completes the assignment task",
      (await taskStatusByDedupe(`order:${orderId}:courier_assignment`)) ===
        "completed"
    )
  } else {
    check("actual courier assignment completes the assignment task", false)
  }

  await db.transaction((tx) =>
    events.onOrderDeliveredTx(tx, { orderId, actorId: 1 })
  )
  check(
    "delivered order completes courier delivery task",
    (await taskStatusByDedupe(`order:${orderId}:delivery`)) === "completed"
  )

  const orderPayment = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(eq(schema.payments.orderId, orderId))
    .limit(1)
    .then((rows) => rows[0])

  check("order payment prerequisite exists", Boolean(orderPayment))

  if (orderPayment) {
    await db.transaction((tx) =>
      events.onCodCollectedTx(tx, {
        orderId,
        paymentId: orderPayment.id,
        amount: createdOrder.total,
      })
    )
    check(
      "COD collection completes finance task",
      (await taskStatusByDedupe(`order:${orderId}:cod_collection`)) ===
        "completed"
    )

    await db.transaction((tx) =>
      events.onPaymentFailedTx(tx, {
        orderId,
        paymentId: orderPayment.id,
        amount: createdOrder.total,
        message: "خطای تست پرداخت",
      })
    )
    await db.transaction((tx) =>
      events.onPaymentFailedTx(tx, {
        orderId,
        paymentId: orderPayment.id,
        amount: createdOrder.total,
        message: "خطای تست پرداخت",
      })
    )
    check(
      "payment failure creates one idempotent finance task",
      (await taskCountByDedupe(`payment:${orderPayment.id}:failure`)) === 1
    )

    await db.transaction((tx) =>
      events.onRefundTx(tx, {
        orderId,
        paymentId: orderPayment.id,
        amount: createdOrder.total,
        message: "بازگشت وجه تست",
      })
    )
    await db.transaction((tx) =>
      events.onRefundTx(tx, {
        orderId,
        paymentId: orderPayment.id,
        amount: createdOrder.total,
        message: "بازگشت وجه تست",
      })
    )
    check(
      "refund creates one idempotent finance task",
      (await taskCountByDedupe(`payment:${orderPayment.id}:refund`)) === 1
    )
  }

  await db.transaction((tx) =>
    events.onOrderCancelledTx(tx, {
      orderId,
      actorId: customer.id,
      customerInitiated: true,
      wasPaid: true,
    })
  )
  await db.transaction((tx) =>
    events.onOrderCancelledTx(tx, {
      orderId,
      actorId: customer.id,
      customerInitiated: true,
      wasPaid: true,
    })
  )
  check(
    "customer cancellation creates one support case",
    (await taskCountByDedupe(`order:${orderId}:support_cancel`)) === 1
  )
  check(
    "customer cancellation creates one refund review",
    (await taskCountByDedupe(`order:${orderId}:refund_review`)) === 1
  )

  /* ================= INVENTORY EVENTS ================= */

  const inventorySettings = await db
    .select({ value: schema.storeSettings.value })
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.key, "inventory.lowStockThreshold"))
    .limit(1)
    .then((rows) => rows[0])

  let threshold = 10
  try {
    const parsed = inventorySettings?.value
      ? JSON.parse(inventorySettings.value)
      : 10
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
    "low stock creates one idempotent inventory task",
    (await taskCountByDedupe(`inventory:low:${product.id}`)) === 1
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
    })
  )
  check(
    "incoming stock creates warehouse receiving task",
    (await taskCountByDedupe(
      `inventory:receive:${product.id}:${threshold + 40}`
    )) === 1
  )
  check(
    "incoming stock completes low stock task",
    (await taskStatusByDedupe(`inventory:low:${product.id}`)) === "completed"
  )

  /* ================= COUNTERS STAY SEPARATE ================= */

  const taskCounts = await tasksService.getTaskCounts(customerUser)
  const unreadNotifications = await notifications.getUnreadNotificationCount(
    customerUser
  )

  const dbOpenTasks = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.tasks)
    .where(
      and(
        eq(schema.tasks.assignedUserId, customer.id),
        sql`${schema.tasks.status} IN ('pending','in_progress','waiting')`
      )
    )
    .then((rows) => Number(rows[0]?.total ?? 0))

  check(
    "task counter counts only open tasks assigned to the actor",
    taskCounts.open === dbOpenTasks
  )

  const dbUnread = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.notifications)
    .leftJoin(
      schema.notificationReads,
      and(
        eq(schema.notificationReads.notificationId, schema.notifications.id),
        eq(schema.notificationReads.userId, customer.id)
      )
    )
    .where(
      and(
        eq(schema.notifications.userId, customer.id),
        isNull(schema.notificationReads.id)
      )
    )
    .then((rows) => Number(rows[0]?.total ?? 0))

  check(
    "notification unread count is independent from task count",
    unreadNotifications === dbUnread
  )

  /* ================= RESULTS ================= */

  const failed = results.filter((result) => !result.passed)

  for (const result of results) {
    console.log(`${result.passed ? "PASS" : "FAIL"} — ${result.name}`)
    if (!result.passed && result.detail) {
      console.log(`      ${result.detail}`)
    }
  }

  console.log(
    `\n${results.length - failed.length}/${results.length} checks passed`
  )

  const client = (db as unknown as { $client?: { close?: () => void } })
    .$client
  client?.close?.()

  if (fs.existsSync(testDb)) fs.unlinkSync(testDb)

  if (failed.length > 0) {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
