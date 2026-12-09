import { inArray } from "drizzle-orm"

import { DEFAULT_ROLES, PERMISSIONS } from "@/app/feature/rbac/defaults"

import { db } from "@/db"
import {
  permissions,
  rolePermissions,
  roles,
  staffProfiles,
  userRoles,
  users,
} from "@/db/schema"

/**
 * Idempotently installs the canonical permission catalogue and default roles,
 * then maps any legacy `users.role` administrators onto the RBAC tables.
 *
 * This runs after a fresh seed and is safe to run repeatedly.
 */
export async function seedRbac() {
  await db
    .insert(permissions)
    .values(
      PERMISSIONS.map((permission) => ({
        key: permission.key,
        name: permission.name,
        description: permission.description,
        module: permission.module,
        action: permission.action,
        sortOrder: permission.sortOrder,
      }))
    )
    .onConflictDoNothing()

  await db
    .insert(roles)
    .values(
      DEFAULT_ROLES.map((role) => ({
        key: role.key,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        isSuperAdmin: role.isSuperAdmin,
      }))
    )
    .onConflictDoNothing()

  const [permissionRows, roleRows] = await Promise.all([
    db.select().from(permissions),
    db.select().from(roles),
  ])

  const permissionIdByKey = new Map(
    permissionRows.map((permission) => [permission.key, permission.id])
  )
  const roleByKey = new Map(roleRows.map((role) => [role.key, role]))

  const assignments = DEFAULT_ROLES.flatMap((role) => {
    const roleRow = roleByKey.get(role.key)
    if (!roleRow) return []

    return role.permissions.flatMap((permissionKey) => {
      const permissionId = permissionIdByKey.get(permissionKey)
      if (!permissionId) return []

      return [{ roleId: roleRow.id, permissionId }]
    })
  })

  if (assignments.length > 0) {
    await db.insert(rolePermissions).values(assignments).onConflictDoNothing()
  }

  /* Map legacy administrators so existing deployments keep working. */
  const legacyAdmins = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(inArray(users.role, ["super_admin", "admin"]))

  if (legacyAdmins.length === 0) return

  await db
    .insert(staffProfiles)
    .values(
      legacyAdmins.map((admin) => ({
        userId: admin.id,
        isActive: true,
      }))
    )
    .onConflictDoNothing()

  const superAdminRole = roleByKey.get("super_admin")
  const adminManagerRole = roleByKey.get("admin_manager")

  const userRoleRows = legacyAdmins.flatMap((admin) => {
    const roleRow =
      admin.role === "super_admin" ? superAdminRole : adminManagerRole

    if (!roleRow) return []

    return [
      {
        userId: admin.id,
        roleId: roleRow.id,
        isActive: true,
      },
    ]
  })

  if (userRoleRows.length > 0) {
    await db.insert(userRoles).values(userRoleRows).onConflictDoNothing()
  }
}
