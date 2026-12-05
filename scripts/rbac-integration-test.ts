import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-rbac-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: condition, detail })
}

async function main() {
  const { db } = await import("@/db")
  const { eq, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const rbacService = await import("@/app/feature/rbac/service")
  const rbacRepo = await import("@/app/feature/rbac/repository")
  const customerService = await import("@/app/feature/customer/service")

  const superUser = await authRepo.findUserById(1)
  check("super admin loads with RBAC context", Boolean(superUser?.isSuperAdmin))
  check(
    "super admin implicitly owns all permissions",
    Boolean(superUser && superUser.permissions.includes("roles.manage"))
  )

  const customer = await db
    .select({ id: schema.users.id, role: schema.users.role })
    .from(schema.users)
    .where(
      sql`${schema.users.role} = 'user' AND NOT EXISTS (
        SELECT 1 FROM user_roles ur
        WHERE ur.user_id = ${schema.users.id} AND ur.is_active = 1
      )`
    )
    .limit(1)
    .then((rows) => rows[0])

  check("a customer account exists for testing", Boolean(customer))

  if (!superUser || !customer) {
    throw new Error("Seed data prerequisites missing")
  }

  const beforeCustomer = await authRepo.findUserById(customer.id)
  check(
    "customer starts without staff access",
    beforeCustomer !== null &&
      !beforeCustomer.isStaff &&
      beforeCustomer.permissions.length === 0
  )

  // Insert a session to prove permission changes invalidate sessions.
  await db.insert(schema.sessions).values({
    sessionId: `test-session-${Date.now()}`,
    userId: customer.id,
    expiresAt: new Date(Date.now() + 60_000),
  })

  const roleA = await rbacService.createRole(
    {
      key: "test_catalog_viewer",
      name: "تست مشاهده کاتالوگ",
      description: "role for integration test",
      permissionIds: await idsFor(["products.view", "orders.view"]),
    },
    superUser
  )
  check("custom role created", roleA.success && Boolean(roleA.roleId), roleA.message)

  if (!roleA.roleId) throw new Error("roleA missing")

  const assignA = await rbacService.assignStaffRoles(
    { userId: customer.id, roleIds: [roleA.roleId] },
    superUser
  )
  check("existing customer receives staff role", assignA.success, assignA.message)

  const afterAssign = await authRepo.findUserById(customer.id)
  check(
    "customer keeps account and gains only granted permissions",
    afterAssign !== null &&
      afterAssign.isStaff &&
      afterAssign.staffActive &&
      afterAssign.permissions.includes("products.view") &&
      afterAssign.permissions.includes("orders.view") &&
      !afterAssign.permissions.includes("products.create")
  )

  const legacyRow = await db
    .select({ role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, customer.id))
    .then((rows) => rows[0])
  check("legacy role column stays in sync", legacyRow?.role === "admin")

  const remainingSessions = await db
    .select({ id: schema.sessions.id })
    .from(schema.sessions)
    .where(eq(schema.sessions.userId, customer.id))
  check("role assignment invalidates active sessions", remainingSessions.length === 0)

  const roleB = await rbacService.createRole(
    {
      key: "test_inventory_viewer",
      name: "تست مشاهده انبار",
      description: "role for integration test",
      permissionIds: await idsFor(["inventory.view"]),
    },
    superUser
  )

  if (!roleB.roleId) throw new Error("roleB missing")

  const assignBoth = await rbacService.assignStaffRoles(
    { userId: customer.id, roleIds: [roleA.roleId, roleB.roleId] },
    superUser
  )
  check("multiple roles can be assigned", assignBoth.success, assignBoth.message)

  const multi = await authRepo.findUserById(customer.id)
  check(
    "multiple roles union their permissions",
    multi !== null &&
      multi.permissions.includes("products.view") &&
      multi.permissions.includes("orders.view") &&
      multi.permissions.includes("inventory.view") &&
      multi.roles.length === 2
  )

  await db.insert(schema.sessions).values({
    sessionId: `test-session-update-${Date.now()}`,
    userId: customer.id,
    expiresAt: new Date(Date.now() + 60_000),
  })

  const updatedA = await rbacService.updateRole(
    roleA.roleId,
    {
      key: "test_catalog_viewer",
      name: "تست مشاهده کاتالوگ",
      description: "updated description",
      permissionIds: await idsFor(["products.view"]),
    },
    superUser
  )
  check("custom role can be updated", updatedA.success, updatedA.message)

  const sessionsAfterUpdate = await db
    .select({ id: schema.sessions.id })
    .from(schema.sessions)
    .where(eq(schema.sessions.userId, customer.id))
  check(
    "permission update invalidates affected sessions",
    sessionsAfterUpdate.length === 0
  )

  const deactivate = await rbacService.setStaffActive(
    { userId: customer.id, isActive: false },
    superUser
  )
  check("super admin can deactivate staff access", deactivate.success, deactivate.message)

  const inactiveContext = await authRepo.findUserById(customer.id)
  check(
    "inactive staff has no effective permissions",
    inactiveContext !== null &&
      inactiveContext.isStaff &&
      !inactiveContext.staffActive &&
      inactiveContext.permissions.length === 0 &&
      inactiveContext.roles.length === 0
  )

  const reactivate = await rbacService.setStaffActive(
    { userId: customer.id, isActive: true },
    superUser
  )
  check("staff access can be reactivated", reactivate.success, reactivate.message)

  const reactivatedContext = await authRepo.findUserById(customer.id)
  check(
    "reactivated staff regains role permissions",
    reactivatedContext !== null &&
      reactivatedContext.staffActive &&
      reactivatedContext.permissions.includes("products.view")
  )

  const detail = await rbacService.getStaffDetail(customer.id)
  check(
    "staff detail exposes assignment history",
    detail !== null && detail.history.filter((item) => item.isActive).length === 2
  )

  // Privilege escalation: an actor may not grant permissions they do not hold.
  const limitedActor = await authRepo.findUserById(customer.id)
  if (!limitedActor) throw new Error("limited actor missing")
  const escalation = await rbacService.createRole(
    {
      key: "test_escalation",
      name: "تست ارتقای دسترسی",
      description: "attempt",
      permissionIds: await idsFor(["products.create"]),
    },
    limitedActor
  )
  check(
    "privilege escalation is rejected",
    !escalation.success &&
      Boolean(escalation.message?.includes("بیشتر از دسترسی")),
    escalation.message
  )

  const selfChange = await rbacService.assignStaffRoles(
    { userId: superUser.id, roleIds: [roleA.roleId] },
    superUser
  )
  check("self role change is blocked", !selfChange.success, selfChange.message)

  const selfDeactivate = await rbacService.setStaffActive(
    { userId: superUser.id, isActive: false },
    superUser
  )
  check(
    "self deactivation is blocked",
    !selfDeactivate.success,
    selfDeactivate.message
  )

  const superAdmins = await rbacRepo.getSuperAdminUserIdsRepository()
  check("at least one active super admin remains", superAdmins.length >= 1)

  const deleteAssigned = await rbacService.deleteRole(roleA.roleId, superUser)
  check(
    "role assigned to staff cannot be deleted",
    !deleteAssigned.success,
    deleteAssigned.message
  )

  const staffAsCustomer = await customerService.setCustomerActiveService(
    { id: customer.id, isActive: false },
    superUser.id
  )
  check(
    "customer screen cannot deactivate staff access",
    !staffAsCustomer.success,
    staffAsCustomer.message
  )

  const revokeAll = await rbacService.assignStaffRoles(
    { userId: customer.id, roleIds: [] },
    superUser
  )
  check("roles can be fully revoked", revokeAll.success, revokeAll.message)

  const afterRevoke = await authRepo.findUserById(customer.id)
  check(
    "revoked staff loses permissions but keeps account",
    afterRevoke !== null &&
      afterRevoke.isStaff &&
      afterRevoke.permissions.length === 0 &&
      afterRevoke.roles.length === 0
  )

  const deleteA = await rbacService.deleteRole(roleA.roleId, superUser)
  const deleteB = await rbacService.deleteRole(roleB.roleId, superUser)
  check(
    "unassigned custom roles can be deleted",
    deleteA.success && deleteB.success,
    `${deleteA.message} / ${deleteB.message}`
  )

  const auditRows = await db
    .select({ id: schema.adminLogs.id, action: schema.adminLogs.action })
    .from(schema.adminLogs)
    .where(eq(schema.adminLogs.action, "ROLE_CREATED"))
  check("RBAC changes are written to the audit log", auditRows.length >= 2)

  const finalDetail = await rbacService.getStaffDetail(customer.id)
  check(
    "history survives role revocation",
    finalDetail !== null && finalDetail.history.length >= 2,
    `${finalDetail?.history.length ?? 0} records`
  )

  // Report
  let failed = 0
  for (const result of results) {
    const icon = result.passed ? "PASS" : "FAIL"
    if (!result.passed) failed += 1
    console.log(`${icon} — ${result.name}${result.detail ? ` (${result.detail})` : ""}`)
  }

  console.log(`\n${results.length - failed}/${results.length} checks passed`)

  const client = (db as unknown as { $client?: { close?: () => void } })
    .$client
  client?.close?.()
  fs.unlinkSync(testDb)

  if (failed > 0) process.exit(1)
}

async function idsFor(keys: string[]) {
  const repo = await import("@/app/feature/rbac/repository")
  const permissions = await repo.getPermissionsByKeysRepository(keys)
  return permissions.map((permission) => permission.id)
}

main().catch((error) => {
  console.error(error)
  try {
    fs.unlinkSync(testDb)
  } catch {}
  process.exit(1)
})
