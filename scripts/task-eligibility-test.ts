import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-task-eligibility-test.db")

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
  const { eq, isNull } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const access = await import("@/app/feature/auth/access")
  const tasksRepo = await import("@/app/feature/tasks/repository")
  const tasksService = await import("@/app/feature/tasks/service")
  const policy = await import("@/app/feature/tasks/policy")

  const stamp = Date.now()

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

  function makeUser(input: {
    id?: number
    name?: string
    role?: "user" | "admin" | "super_admin"
    isSuperAdmin?: boolean
    roleKeys?: string[]
    permissions: string[]
    isStaff?: boolean
    staffActive?: boolean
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
      id: input.id ?? 940_000,
      name: input.name ?? "کاربر تست دسترسی",
      email: `task-eligibility-${input.id ?? 940_000}@example.com`,
      phone: null,
      role: input.role ?? ("admin" as const),
      wallet: 0,
      isActive: true,
      avatarUrl: null,
      createdAt: new Date(),
      roles,
      permissions: input.permissions,
      isSuperAdmin: Boolean(input.isSuperAdmin),
      isStaff: input.isStaff ?? true,
      staffActive: input.staffActive ?? true,
    }
  }

  async function createTask(input: Parameters<typeof tasksRepo.insertTaskTx>[1]) {
    return db.transaction((tx) => tasksRepo.insertTaskTx(tx, input))
  }

  async function assignedUserOf(taskId: number) {
    const row = await db
      .select({ assignedUserId: schema.tasks.assignedUserId })
      .from(schema.tasks)
      .where(eq(schema.tasks.id, taskId))
      .limit(1)
      .then((rows) => rows[0])
    return row?.assignedUserId ?? null
  }

  /* ================= FIXTURES ================= */

  const analyst = await authRepo.findUserById(9)
  const managerStaff = await authRepo.findUserById(3)
  const supportStaff = await authRepo.findUserById(33)

  check(
    "fixtures: analyst has no task execution permission",
    Boolean(analyst && analyst.permissions.includes("tasks.view")) &&
      Boolean(analyst && !analyst.permissions.includes("tasks.manage")),
    JSON.stringify(analyst?.permissions)
  )
  check(
    "fixtures: manager can execute order work",
    Boolean(
      managerStaff &&
        (managerStaff.permissions.includes("orders.process") ||
          managerStaff.permissions.includes("orders.approve"))
    ),
    JSON.stringify(managerStaff?.permissions)
  )
  check(
    "fixtures: support agent can execute generic tasks",
    Boolean(supportStaff && supportStaff.permissions.includes("tasks.manage")),
    JSON.stringify(supportStaff?.permissions)
  )

  if (!analyst || !managerStaff || !supportStaff) {
    throw new Error("missing task eligibility fixtures")
  }

  /*
   * `tasks.manage_all` is the strongest assigner; eligibility is still
   * enforced for this actor, which is what the assignment checks below prove.
   */
  const assigner = makeUser({
    id: 2,
    permissions: [
      "tasks.view",
      "tasks.manage",
      "tasks.assign",
      "tasks.reassign",
      "tasks.manage_all",
    ],
  })

  /* ================= 1. UI PERMISSION SOURCE ================= */

  const explicitPermissionUser = makeUser({
    id: 9_401_001,
    role: "user",
    permissions: ["tasks.assign"],
  })

  check(
    "admin entry is granted by permission, regardless of the legacy role name",
    access.canAccessAdminPanel(explicitPermissionUser) &&
      access.hasPermission(explicitPermissionUser, "tasks.assign"),
    JSON.stringify(explicitPermissionUser.permissions)
  )

  const legacyAdminWithoutPermissions = makeUser({
    id: 9_401_002,
    role: "admin",
    permissions: [],
  })

  check(
    "legacy admin role name alone does not enable admin actions",
    !access.canAccessAdminPanel(legacyAdminWithoutPermissions)
  )

  check(
    "deactivated staff loses UI access even with permissions",
    !access.canAccessAdminPanel({
      ...explicitPermissionUser,
      staffActive: false,
    })
  )

  /* ================= 2. EXECUTION vs ASSIGNMENT PERMISSION ================= */

  check(
    "execution permission is enough to perform a task",
    policy.canExecuteTask(
      { type: "courier_delivery" },
      makeUser({ permissions: ["courier.update"] })
    )
  )

  check(
    "assignment permission alone does not make a task executable",
    !policy.canExecuteTask(
      { type: "courier_delivery" },
      makeUser({ permissions: ["tasks.assign", "tasks.manage"] })
    )
  )

  /* ================= 3. ASSIGNMENT OPTIONS (UI DATA) ================= */

  const orderReviewOptions = await tasksService.getTaskAssignmentOptions(
    assigner,
    { type: "order_review" }
  )

  check(
    "ineligible staff are not offered in the assign control",
    !orderReviewOptions.staff.some((member) => member.id === analyst.id),
    JSON.stringify(orderReviewOptions.staff.map((member) => member.id))
  )

  check(
    "eligible staff are offered in the assign control",
    orderReviewOptions.staff.some((member) => member.id === managerStaff.id),
    JSON.stringify(orderReviewOptions.staff.map((member) => member.id))
  )

  check(
    "roles without execution permission are not offered",
    !orderReviewOptions.roles.some((role) => role.key === "analyst")
  )

  check(
    "assign control explains the required execution permissions",
    orderReviewOptions.requiredPermissions.includes("پردازش سفارش"),
    JSON.stringify(orderReviewOptions.requiredPermissions)
  )

  const viewerOptions = await tasksService.getTaskAssignmentOptions(
    makeUser({ id: 9_401_003, permissions: ["tasks.view"] }),
    { type: "order_review" }
  )

  check(
    "assignment UI is empty for users without an assignment permission",
    viewerOptions.staff.length === 0 && viewerOptions.roles.length === 0
  )

  /* ================= 4. INELIGIBLE USER IS REJECTED ================= */

  const orderReviewTaskId = await createTask({
    type: "order_review",
    title: `بررسی سفارش صلاحیت ${stamp}`,
    relatedType: "order",
    relatedId: 950_000 + (stamp % 1000),
    dedupeKey: `test:eligibility:order:${stamp}`,
  })

  check("order review fixture is created", orderReviewTaskId !== null)
  if (!orderReviewTaskId) throw new Error("order review task missing")

  const blockedUserAssignment = await tasksService.assignTask(assigner, {
    taskId: orderReviewTaskId,
    assignedUserId: analyst.id,
    assignedRoleId: null,
  })

  check(
    "manager cannot assign an order review to a user without execution permission",
    blockedUserAssignment.success === false,
    blockedUserAssignment.message
  )

  check(
    "ineligibility error explains the required permission",
    Boolean(
      blockedUserAssignment.message?.includes("پردازش سفارش") &&
        blockedUserAssignment.message?.includes("مجوز اجرای")
    ),
    blockedUserAssignment.message
  )

  check(
    "rejected assignment does not change the task",
    (await assignedUserOf(orderReviewTaskId)) === null
  )

  const analystRole = roleByKey.get("analyst")
  check("analyst role fixture exists", Boolean(analystRole))

  if (analystRole) {
    const blockedRoleAssignment = await tasksService.assignTask(assigner, {
      taskId: orderReviewTaskId,
      assignedRoleId: analystRole.id,
    })

    check(
      "a role without the execution permission cannot be made responsible",
      blockedRoleAssignment.success === false,
      blockedRoleAssignment.message
    )
  }

  /* ================= 5. ELIGIBLE USER RECEIVES AND EXECUTES ================= */

  const eligibleAssignment = await tasksService.assignTask(assigner, {
    taskId: orderReviewTaskId,
    assignedUserId: managerStaff.id,
    assignedRoleId: null,
  })

  check(
    "eligible user can receive an order review task",
    eligibleAssignment.success,
    eligibleAssignment.message
  )

  check(
    "accepted assignment persists",
    (await assignedUserOf(orderReviewTaskId)) === managerStaff.id
  )

  const genericTaskId = await createTask({
    type: "custom",
    title: `وظیفه عمومی صلاحیت ${stamp}`,
    dedupeKey: `test:eligibility:custom:${stamp}`,
  })

  check("generic fixture is created", genericTaskId !== null)
  if (!genericTaskId) throw new Error("generic task missing")

  const supportAssignment = await tasksService.assignTask(assigner, {
    taskId: genericTaskId,
    assignedUserId: supportStaff.id,
    assignedRoleId: null,
  })

  check(
    "eligible support agent can receive a generic task",
    supportAssignment.success,
    supportAssignment.message
  )

  const supportStart = await tasksService.startTask(supportStaff, genericTaskId)
  check(
    "eligible user can receive and start the task",
    supportStart.success,
    supportStart.message
  )

  const supportComplete = await tasksService.updateTaskStatus(
    supportStaff,
    genericTaskId,
    "completed",
    "انجام شد"
  )
  check(
    "eligible user can execute the task to completion",
    supportComplete.success,
    supportComplete.message
  )

  /* ================= 6. REASSIGNMENT USES THE SAME RULE ================= */

  const reassignTaskId = await createTask({
    type: "custom",
    title: `وظیفه بازتخصیص صلاحیت ${stamp}`,
    assignedUserId: supportStaff.id,
    dedupeKey: `test:eligibility:reassign:${stamp}`,
  })

  check("reassignment fixture is created", reassignTaskId !== null)
  if (!reassignTaskId) throw new Error("reassignment task missing")

  const blockedReassignment = await tasksService.assignTask(assigner, {
    taskId: reassignTaskId,
    assignedUserId: analyst.id,
    assignedRoleId: null,
    note: "بازتخصیص نامعتبر",
  })

  check(
    "reassignment to an ineligible user is rejected",
    blockedReassignment.success === false,
    blockedReassignment.message
  )

  check(
    "rejected reassignment keeps the previous assignee",
    (await assignedUserOf(reassignTaskId)) === supportStaff.id
  )

  const allowedReassignment = await tasksService.assignTask(assigner, {
    taskId: reassignTaskId,
    assignedUserId: managerStaff.id,
    assignedRoleId: null,
    note: "بازتخصیص مجاز",
  })

  check(
    "reassignment to an eligible user succeeds",
    allowedReassignment.success,
    allowedReassignment.message
  )

  /* ================= 7. DIRECT SERVER CALL CANNOT BYPASS ================= */

  const directTaskId = await createTask({
    type: "cod_collection",
    title: `وصول COD صلاحیت ${stamp}`,
    relatedType: "order",
    relatedId: 951_000 + (stamp % 1000),
    dedupeKey: `test:eligibility:direct:${stamp}`,
  })

  check("direct-path fixture is created", directTaskId !== null)
  if (!directTaskId) throw new Error("direct task missing")

  // Same entry point every Server Action and any future API route must use.
  const directAttempt = await tasksService.assignTask(assigner, {
    taskId: directTaskId,
    assignedUserId: analyst.id,
    assignedRoleId: null,
  })

  check(
    "direct server call cannot assign to an ineligible user",
    directAttempt.success === false,
    directAttempt.message
  )

  const directRoleAttempt = await tasksService.assignTask(assigner, {
    taskId: directTaskId,
    assignedRoleId: roleByKey.get("courier")?.id ?? null,
  })

  check(
    "direct server call cannot assign a payment task to a role without payments.collect",
    directRoleAttempt.success === false,
    directRoleAttempt.message
  )

  /* ================= RESULT ================= */

  const failed = results.filter((result) => !result.passed)

  for (const result of results) {
    console.log(
      `${result.passed ? "PASS" : "FAIL"} — ${result.name}${
        !result.passed && result.detail ? ` (${result.detail})` : ""
      }`
    )
  }

  console.log(
    `\n${results.length - failed.length}/${results.length} checks passed`
  )

  if (failed.length > 0) {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
