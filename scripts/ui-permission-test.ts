import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-ui-permission-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: Boolean(condition), detail })
}

function read(relative: string) {
  return fs.readFileSync(path.resolve(relative), "utf8")
}

async function main() {
  const { db } = await import("@/db")
  const { eq, and } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const access = await import("@/app/feature/auth/access")
  const orderPermissions = await import("@/app/feature/order/permissions")

  const { createAccess, hasPermission, hasAnyPermission, hasAllPermissions } =
    access
  const { orderStatusRequirement, permittedOrderTransitions } =
    orderPermissions

  /* ------------------------------------------------------------------ */
  /* 1. Matrix helper semantics                                          */
  /* ------------------------------------------------------------------ */

  const analystMatrix = {
    isSuperAdmin: false,
    permissions: ["orders.view", "products.view"],
  }
  const analyst = createAccess(analystMatrix)

  check(
    "hasPermission: granted permission is true",
    analyst.hasPermission("orders.view")
  )
  check(
    "hasPermission: missing permission is false",
    !analyst.hasPermission("shipping.update_status")
  )
  check(
    "hasAnyPermission: true when one is granted",
    analyst.hasAnyPermission(["shipping.update_status", "orders.view"])
  )
  check(
    "hasAnyPermission: false when none is granted",
    !analyst.hasAnyPermission(["shipping.update_status", "orders.process"])
  )
  check(
    "hasAllPermissions: false when one is missing",
    !analyst.hasAllPermissions(["orders.view", "shipping.update_status"])
  )
  check(
    "hasAllPermissions: true when all are granted",
    analyst.hasAllPermissions(["orders.view", "products.view"])
  )
  check(
    "hasAllPermissions: empty requirement is trivially true",
    analyst.hasAllPermissions([])
  )

  const shippingMatrix = {
    isSuperAdmin: false,
    permissions: ["orders.view", "shipping.update_status"],
  }
  const shipper = createAccess(shippingMatrix)
  check(
    "shipping permission holder can record shipment",
    shipper.hasAnyPermission(orderStatusRequirement("shipped"))
  )
  check(
    "shipping permission holder cannot confirm/cancel orders",
    !shipper.hasAnyPermission(orderStatusRequirement("confirmed"))
  )

  const superMatrix = { isSuperAdmin: true, permissions: [] }
  check(
    "super admin owns every permission without listing them",
    createAccess(superMatrix).hasPermission("roles.manage")
  )
  check(
    "empty matrix denies everything",
    !createAccess(access.EMPTY_ACCESS_MATRIX).hasPermission("orders.view")
  )
  check(
    "shared helpers match the checker (single implementation)",
    hasPermission(analystMatrix, "orders.view") ===
      analyst.hasPermission("orders.view") &&
      hasAnyPermission(analystMatrix, ["orders.process", "orders.view"]) ===
        analyst.hasAnyPermission(["orders.process", "orders.view"]) &&
      hasAllPermissions(analystMatrix, ["orders.view", "products.view"]) ===
        analyst.hasAllPermissions(["orders.view", "products.view"])
  )

  /* ------------------------------------------------------------------ */
  /* 2. Order transition requirements (UI and server share one table)     */
  /* ------------------------------------------------------------------ */

  check(
    "shipped/delivered require the shipping requirement",
    orderStatusRequirement("shipped").includes("shipping.update_status") &&
      orderStatusRequirement("delivered").includes("shipping.update_status")
  )
  check(
    "workflow statuses never accept shipping.update_status alone",
    !orderStatusRequirement("confirmed").includes("shipping.update_status") &&
      !orderStatusRequirement("canceled").includes("shipping.update_status")
  )

  const allTransitions = [
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "canceled",
  ]
  const analystTransitions = permittedOrderTransitions(
    allTransitions,
    (requirement) => analyst.hasAnyPermission(requirement)
  )
  check(
    "analyst (orders.view only) is offered no order transitions",
    analystTransitions.length === 0,
    analystTransitions.join(",")
  )

  const shipperTransitions = permittedOrderTransitions(
    allTransitions,
    (requirement) => shipper.hasAnyPermission(requirement)
  )
  check(
    "shipping permission offers only shipping transitions",
    shipperTransitions.join(",") === "shipped,delivered",
    shipperTransitions.join(",")
  )

  const orderManagerTransitions = permittedOrderTransitions(
    allTransitions,
    (requirement) =>
      createAccess({
        isSuperAdmin: false,
        permissions: ["orders.view", "orders.process", "orders.approve"],
      }).hasAnyPermission(requirement)
  )
  check(
    "orders.process/approve offers the workflow transitions",
    orderManagerTransitions.join(",") ===
      "confirmed,processing,shipped,delivered,canceled",
    orderManagerTransitions.join(",")
  )

  /* ------------------------------------------------------------------ */
  /* 3. Real permission data drives the matrix (DB resolved)             */
  /* ------------------------------------------------------------------ */

  const staffAssignments = await db
    .selectDistinct({ userId: schema.userRoles.userId })
    .from(schema.userRoles)
    .where(eq(schema.userRoles.isActive, true))
    .then((rows) => rows.map((row) => row.userId))

  const staffUsers = (
    await Promise.all(staffAssignments.map((id) => authRepo.findUserById(id)))
  ).filter((user): user is NonNullable<typeof user> => Boolean(user))

  check("seeded staff users exist", staffUsers.length > 0)

  const superUser = staffUsers.find((user) => user.isSuperAdmin)
  check(
    "a seeded super admin resolves every permission key",
    Boolean(superUser && superUser.permissions.includes("roles.manage"))
  )

  const nonAdminStaff = staffUsers.filter((user) => !user.isSuperAdmin)
  check("non-admin staff users exist for matrix checks", nonAdminStaff.length > 0)

  for (const user of nonAdminStaff) {
    const matrix = createAccess({
      permissions: user.permissions,
      isSuperAdmin: user.isSuperAdmin,
    })
    const wrongGrant = user.permissions.some(
      (permission) => !matrix.hasPermission(permission)
    )
    const wrongDenial = ["orders.process", "products.delete", "roles.manage"]
      .filter((permission) => !user.permissions.includes(permission))
      .some((permission) => matrix.hasPermission(permission))
    check(
      `matrix mirrors server permissions for user #${user.id}`,
      !wrongGrant && !wrongDenial
    )
  }

  const analystUser = nonAdminStaff.find(
    (user) => !user.permissions.includes("shipping.update_status")
  )
  check(
    "a staff user without shipping permission exists (UI must disable shipping)",
    Boolean(analystUser)
  )
  if (analystUser) {
    const analystUi = createAccess({
      permissions: analystUser.permissions,
      isSuperAdmin: false,
    })
    check(
      `user #${analystUser.id} gets no shipping transition in the UI`,
      !analystUi.hasAnyPermission(orderStatusRequirement("shipped")) &&
        permittedOrderTransitions(allTransitions, (requirement) =>
          analystUi.hasAnyPermission(requirement)
        ).length === 0
    )
  }

  const shippingRole = await db
    .select({
      roleId: schema.roles.id,
      roleKey: schema.roles.key,
    })
    .from(schema.roles)
    .innerJoin(schema.rolePermissions, eq(schema.rolePermissions.roleId, schema.roles.id))
    .innerJoin(
      schema.permissions,
      eq(schema.permissions.id, schema.rolePermissions.permissionId)
    )
    .where(
      and(
        eq(schema.permissions.key, "shipping.update_status"),
        eq(schema.roles.isSuperAdmin, false)
      )
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)

  check(
    "a non-super-admin role grants shipping.update_status in seed data",
    Boolean(shippingRole),
    shippingRole?.roleKey
  )

  const shippingHolder = staffUsers.find((user) =>
    user.roles.some((role) => role.id === shippingRole?.roleId)
  )
  if (shippingHolder) {
    const holderUi = createAccess({
      permissions: shippingHolder.permissions,
      isSuperAdmin: shippingHolder.isSuperAdmin,
    })
    check(
      `user #${shippingHolder.id} with shipping permission gets the shipping control`,
      holderUi.hasAnyPermission(orderStatusRequirement("shipped"))
    )
  } else {
    check(
      "no seated user holds the shipping role (skipped enabled-control check)",
      true,
      "role exists but is unassigned"
    )
  }

  /* ------------------------------------------------------------------ */
  /* 4. A permission change is picked up on the next resolution          */
  /* ------------------------------------------------------------------ */

  const probeUser = await authRepo
    .createUser({
      name: "UI matrix probe",
      email: `ui-matrix-probe-${Date.now()}@example.test`,
      passwordHash: "probe",
    })
    .then((rows) => rows[0])

  const probePermission = await db
    .select({ id: schema.permissions.id })
    .from(schema.permissions)
    .where(eq(schema.permissions.key, "shipping.update_status"))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  const probeRole = await db
    .insert(schema.roles)
    .values({
      key: `ui_matrix_probe_${Date.now()}`,
      name: "UI matrix probe",
      isSystem: false,
      isSuperAdmin: false,
    })
    .returning({ id: schema.roles.id })
    .then((rows) => rows[0])

  const probeMatrix = async () => {
    const resolved = await authRepo.findUserById(probeUser.id)
    return createAccess({
      permissions: resolved?.permissions ?? [],
      isSuperAdmin: resolved?.isSuperAdmin ?? false,
    })
  }

  if (probeUser && probePermission && probeRole) {
    await db
      .insert(schema.staffProfiles)
      .values({ userId: probeUser.id, isActive: true })
    await db.insert(schema.userRoles).values({
      userId: probeUser.id,
      roleId: probeRole.id,
      isActive: true,
    })

    check(
      "a freshly assigned role starts without shipping.update_status",
      !(await probeMatrix()).hasAnyPermission(
        orderStatusRequirement("shipped")
      )
    )

    await db.insert(schema.rolePermissions).values({
      roleId: probeRole.id,
      permissionId: probePermission.id,
    })

    check(
      "granting shipping.update_status enables the shipping control after refresh",
      (await probeMatrix()).hasAnyPermission(orderStatusRequirement("shipped"))
    )

    await db
      .update(schema.userRoles)
      .set({ isActive: false })
      .where(
        and(
          eq(schema.userRoles.userId, probeUser.id),
          eq(schema.userRoles.roleId, probeRole.id)
        )
      )

    check(
      "revoking it disables the shipping control after refresh",
      !(await probeMatrix()).hasAnyPermission(
        orderStatusRequirement("shipped")
      )
    )
  } else {
    check("probe user/role/permission rows could be created", false)
  }

  /* ------------------------------------------------------------------ */
  /* 5. Server authorization is still the authority                      */
  /* ------------------------------------------------------------------ */

  const updateStatus = read("src/app/feature/order/actions/update-status.ts")
  check(
    "order status action still guards with requireAnyPermission",
    updateStatus.includes("requireAnyPermission(")
  )
  check(
    "order status action uses the shared transition requirements",
    updateStatus.includes("orderStatusRequirement(requestedStatus)")
  )
  check(
    "order status action does not trust UI-provided permissions",
    !/input\.(permissions|isSuperAdmin)|formData.*permission/i.test(updateStatus)
  )

  const guardedActionFiles = [
    "src/app/feature/order/actions/update-status.ts",
    "src/app/feature/product/actions/delete-product.ts",
    "src/app/feature/product/actions/update-status.ts",
    "src/app/feature/product/actions/variants.ts",
    "src/app/feature/review/actions.ts",
    "src/app/feature/brand/actions/admin.ts",
    "src/app/feature/inventory/actions/adjust-stock.ts",
    "src/app/feature/inventory/actions/receive-stock.ts",
  ]
  for (const file of guardedActionFiles) {
    if (!fs.existsSync(path.resolve(file))) {
      check(`guard file exists: ${file}`, false)
      continue
    }
    const source = read(file)
    check(
      `server guard present in ${file}`,
      /requirePermission\(|requireAnyPermission\(|requireAdmin\(|requireSuperAdmin\(/.test(
        source
      )
    )
  }

  check(
    "client access module never imports the database",
    !/from\s+"@\/(db|db\/schema)"/.test(read("src/app/feature/auth/access.ts"))
  )
  check(
    "permission provider is read-only (no server action imports)",
    !/actions\/|@\/db/.test(
      read("src/app/feature/auth/components/PermissionProvider.tsx")
    )
  )

  /* ------------------------------------------------------------------ */
  /* 6. Every admin page is guarded and no control uses role shortcuts   */
  /* ------------------------------------------------------------------ */

  const adminRoot = path.resolve("src/app/admin")
  const pageFiles: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name === "page.tsx") pageFiles.push(full)
    }
  }
  walk(adminRoot)

  const unguardedPages = pageFiles
    .filter((file) => {
      const source = fs.readFileSync(file, "utf8")
      return !/requirePermission\(|requireAdmin\(|requireSuperAdmin\(|requireAnyPermission\(/.test(
        source
      )
    })
    .map((file) => path.relative(process.cwd(), file))

  check(
    "every admin page resolves a server permission guard",
    unguardedPages.length === 0,
    unguardedPages.join(", ")
  )

  /*
   * Only role-based *gating* is a defect worth failing on: a display label may
   * still read the legacy `role` column (e.g. the header greeting).
   */
  const roleShortcutPatterns = [
    /(?:const|let)\s+\w*[Cc]an\w*\s*=[^\n]*\.role\s*===/,
    /\.role\s*===\s*"(?:admin|super_admin)"\s*&&/,
    /\.role\s*!==\s*"(?:admin|super_admin)"\s*&&/,
    /\.roleKey\s*===\s*"(?:admin|super_admin)"\s*&&/,
  ]
  const roleShortcutFiles: string[] = []

  const scanDirs = ["src/app/admin", "src/components/admin"]
  const scanExtra = [
    "src/app/feature/product/components/ProductRowActions.tsx",
    "src/app/feature/brand/components/BrandAdminRowActions.tsx",
    "src/app/feature/review/components/ReviewRowActions.tsx",
  ]
  const scanFile = (file: string) => {
    const source = fs.readFileSync(file, "utf8")
    if (roleShortcutPatterns.some((pattern) => pattern.test(source))) {
      roleShortcutFiles.push(path.relative(process.cwd(), file))
    }
  }
  const walkAll = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walkAll(full)
      else if (/\.(tsx|ts)$/.test(entry.name)) scanFile(full)
    }
  }
  for (const dir of scanDirs) walkAll(path.resolve(dir))
  for (const file of scanExtra) scanFile(path.resolve(file))

  check(
    "admin UI gates on permissions, not role names",
    roleShortcutFiles.length === 0,
    roleShortcutFiles.join(", ")
  )

  /* ------------------------------------------------------------------ */
  /* 7. The controls we audited render from the permission matrix        */
  /* ------------------------------------------------------------------ */

  const matrixProviderChecks: [string, string, string][] = [
    [
      "src/components/admin/AdminShell.tsx",
      "<PermissionProvider",
      "admin shell mounts the permission provider",
    ],
    [
      "src/components/admin/AdminShell.tsx",
      "permissions={props.user.permissions}",
      "provider receives the server-resolved permissions",
    ],
    [
      "src/components/admin/AdminSidebar.tsx",
      "useAccess()",
      "sidebar uses the shared access hook",
    ],
    [
      "src/components/admin/AdminSidebar.tsx",
      "access.hasPermission(item.permission)",
      "sidebar items check their permission",
    ],
    [
      "src/components/admin/AdminHeader.tsx",
      'access.hasPermission("tasks.view")',
      "tasks shortcut is permission-gated",
    ],
    [
      "src/components/admin/AdminHeader.tsx",
      'access.hasPermission("notifications.view")',
      "notification button is permission-gated",
    ],
    [
      "src/app/admin/orders/[id]/page.tsx",
      "permittedOrderTransitions(",
      "order detail filters transitions by permission",
    ],
    [
      "src/app/admin/orders/[id]/page.tsx",
      "allowedTransitions: statusTransitions",
      "timeline only receives permitted transitions",
    ],
    [
      "src/app/admin/orders/[id]/page.tsx",
      "statusTransitions.length > 0",
      "status form hidden without a permitted transition",
    ],
    [
      "src/app/admin/orders/[id]/page.tsx",
      'hasPermission(user, "fulfillment.view")',
      "fulfillment shortcut requires fulfillment.view",
    ],
    [
      "src/app/admin/inventory/[id]/page.tsx",
      'hasPermission(actor, "inventory.adjust")',
      "inventory detail resolves inventory.adjust",
    ],
    [
      "src/app/admin/inventory/[id]/page.tsx",
      "canAdjust ? (",
      "stock adjustment form is gated",
    ],
    [
      "src/app/admin/products/page.tsx",
      "canDelete={canDelete}",
      "product row actions receive delete permission",
    ],
    [
      "src/app/feature/product/components/ProductRowActions.tsx",
      "{canUpdate && status !== \"active\"",
      "product status button requires products.update",
    ],
    [
      "src/app/feature/product/components/ProductRowActions.tsx",
      "{canDelete && (",
      "product delete button requires products.delete",
    ],
    [
      "src/app/admin/brands/page.tsx",
      "canUpdate={canUpdate}",
      "brand row actions receive update permission",
    ],
    [
      "src/app/feature/brand/components/BrandAdminRowActions.tsx",
      "{canUpdate && (",
      "brand toggle requires brands.update",
    ],
    [
      "src/app/feature/brand/components/BrandAdminRowActions.tsx",
      "{canDelete && (",
      "brand delete requires brands.delete",
    ],
    [
      "src/app/admin/reviews/page.tsx",
      'hasPermission(user, "reviews.update")',
      "review moderation resolves reviews.update",
    ],
    [
      "src/app/admin/reviews/page.tsx",
      'hasPermission(user, "reviews.delete")',
      "review deletion resolves reviews.delete",
    ],
    [
      "src/app/feature/review/components/ReviewRowActions.tsx",
      "{canModerate && (",
      "review moderation buttons require reviews.update",
    ],
    [
      "src/app/feature/review/components/ReviewRowActions.tsx",
      "{canDelete && (",
      "review delete button requires reviews.delete",
    ],
    [
      "src/app/admin/products/[id]/variants/page.tsx",
      'hasPermission(user, "inventory.adjust")',
      "variant page resolves the inventory permission for stock",
    ],
    [
      "src/app/feature/product/components/VariantsManager.tsx",
      "{canManageStock && (",
      "variant stock form is gated",
    ],
    [
      "src/app/admin/settings/roles/[id]/page.tsx",
      "canManage && !role.isSystem",
      "role deletion requires roles.manage",
    ],
    [
      "src/app/admin/staff/[id]/page.tsx",
      "detail.staff.isStaff && canManage",
      "staff status toggle requires staff.manage",
    ],
  ]

  for (const [file, needle, label] of matrixProviderChecks) {
    if (!fs.existsSync(path.resolve(file))) {
      check(label, false, `missing file ${file}`)
      continue
    }
    check(label, read(file).includes(needle), `${file} should contain ${needle}`)
  }

  /* ------------------------------------------------------------------ */
  /* 8. Denied actions surface an error instead of crashing              */
  /* ------------------------------------------------------------------ */

  const resilientComponents = [
    "src/app/feature/product/components/ProductRowActions.tsx",
    "src/app/feature/brand/components/BrandAdminRowActions.tsx",
    "src/app/feature/review/components/ReviewRowActions.tsx",
  ]
  for (const file of resilientComponents) {
    const source = read(file)
    check(
      `${file} shows the server denial message instead of throwing`,
      source.includes("!result.success") && source.includes("setError(")
    )
  }

  const sidebar = read("src/components/admin/AdminSidebar.tsx")
  check(
    "sidebar no longer re-implements permission checks",
    !sidebar.includes("permissions.includes(")
  )

  /* ------------------------------------------------------------------ */
  /* Report                                                              */
  /* ------------------------------------------------------------------ */

  const passed = results.filter((result) => result.passed)
  const failed = results.filter((result) => !result.passed)

  for (const result of results) {
    console.log(
      `${result.passed ? "PASS" : "FAIL"}  ${result.name}${
        !result.passed && result.detail ? ` — ${result.detail}` : ""
      }`
    )
  }

  console.log(
    `\n${passed.length}/${results.length} checks passed${
      failed.length ? `, ${failed.length} failed` : ""
    }`
  )

  await db.$client.close?.()

  if (fs.existsSync(testDb)) fs.unlinkSync(testDb)

  if (failed.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
