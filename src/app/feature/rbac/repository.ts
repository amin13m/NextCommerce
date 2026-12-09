import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  permissions,
  rolePermissions,
  roles,
  sessions,
  staffProfiles,
  userRoles,
  users,
} from "@/db/schema"

import type {
  PermissionItem,
  RoleDetail,
  RoleListItem,
  StaffAssignmentHistoryItem,
  StaffCandidate,
  StaffDetail,
  StaffListQuery,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/* ==========================================================================
   PERMISSIONS
   ========================================================================== */

export async function getAllPermissionsRepository(): Promise<
  PermissionItem[]
> {
  const rows = await db
    .select({
      id: permissions.id,
      key: permissions.key,
      name: permissions.name,
      description: permissions.description,
      module: permissions.module,
      action: permissions.action,
      sortOrder: permissions.sortOrder,
    })
    .from(permissions)
    .orderBy(permissions.sortOrder, permissions.id)

  return rows
}

export async function getPermissionsByKeysRepository(
  keys: string[]
): Promise<PermissionItem[]> {
  if (keys.length === 0) return []

  return db
    .select({
      id: permissions.id,
      key: permissions.key,
      name: permissions.name,
      description: permissions.description,
      module: permissions.module,
      action: permissions.action,
      sortOrder: permissions.sortOrder,
    })
    .from(permissions)
    .where(inArray(permissions.key, keys))
    .orderBy(permissions.sortOrder, permissions.id)
}

/* ==========================================================================
   ROLES
   ========================================================================== */

const roleCountsSelect = {
  permissionCount: sql<number>`(
    SELECT COUNT(*) FROM role_permissions rp
    WHERE rp.role_id = "roles"."id"
  )`,
  activeUserCount: sql<number>`(
    SELECT COUNT(DISTINCT ur.user_id) FROM user_roles ur
    WHERE ur.role_id = "roles"."id" AND ur.is_active = 1
  )`,
  permissionModules: sql<string | null>`(
    SELECT GROUP_CONCAT(DISTINCT p.module) FROM role_permissions rp
    INNER JOIN permissions p ON p.id = rp.permission_id
    WHERE rp.role_id = "roles"."id"
  )`,
}

function normalizeModules(value: string | null): string[] {
  return value ? value.split(",").filter(Boolean) : []
}

export async function getRolesRepository(): Promise<RoleListItem[]> {
  const rows = await db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
      description: roles.description,
      isSystem: roles.isSystem,
      isSuperAdmin: roles.isSuperAdmin,
      createdAt: roles.createdAt,
      ...roleCountsSelect,
    })
    .from(roles)
    .where(isNull(roles.deletedAt))
    .orderBy(
      desc(roles.isSuperAdmin),
      desc(roles.isSystem),
      roles.name,
      roles.id
    )

  return rows.map((row) => ({
    ...row,
    permissionCount: Number(row.permissionCount ?? 0),
    activeUserCount: Number(row.activeUserCount ?? 0),
    permissionModules: normalizeModules(row.permissionModules),
  }))
}

export async function getRoleByIdRepository(
  id: number
): Promise<RoleDetail | null> {
  const rows = await db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
      description: roles.description,
      isSystem: roles.isSystem,
      isSuperAdmin: roles.isSuperAdmin,
      createdAt: roles.createdAt,
      ...roleCountsSelect,
    })
    .from(roles)
    .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
    .limit(1)

  const role = rows[0]
  if (!role) return null

  const permissionRows = await db
    .select({
      id: permissions.id,
      key: permissions.key,
      name: permissions.name,
      description: permissions.description,
      module: permissions.module,
      action: permissions.action,
      sortOrder: permissions.sortOrder,
    })
    .from(rolePermissions)
    .innerJoin(
      permissions,
      eq(permissions.id, rolePermissions.permissionId)
    )
    .where(eq(rolePermissions.roleId, id))
    .orderBy(permissions.sortOrder, permissions.id)

  return {
    ...role,
    permissionCount: Number(role.permissionCount ?? 0),
    activeUserCount: Number(role.activeUserCount ?? 0),
    permissionModules: normalizeModules(role.permissionModules),
    permissionIds: permissionRows.map((permission) => permission.id),
    permissions: permissionRows,
  }
}

export async function getRolesByIdsRepository(
  ids: number[]
): Promise<RoleListItem[]> {
  if (ids.length === 0) return []

  const rows = await db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
      description: roles.description,
      isSystem: roles.isSystem,
      isSuperAdmin: roles.isSuperAdmin,
      createdAt: roles.createdAt,
      ...roleCountsSelect,
    })
    .from(roles)
    .where(and(inArray(roles.id, ids), isNull(roles.deletedAt)))

  return rows.map((row) => ({
    ...row,
    permissionCount: Number(row.permissionCount ?? 0),
    activeUserCount: Number(row.activeUserCount ?? 0),
    permissionModules: normalizeModules(row.permissionModules),
  }))
}

export async function roleKeyExistsRepository(
  key: string,
  excludeId?: number
): Promise<boolean> {
  const rows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.key, key))
    .limit(1)

  const existing = rows[0]
  if (!existing) return false
  return existing.id !== excludeId
}

export function createRoleWithPermissionsRepository(
  data: {
    key: string
    name: string
    description: string | null
  },
  permissionIds: number[]
) {
  const now = new Date()

  return db.transaction((tx) => {
    const role = tx
      .insert(roles)
      .values({
        key: data.key,
        name: data.name,
        description: data.description,
        isSystem: false,
        isSuperAdmin: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get()

    insertRolePermissions(tx, role.id, permissionIds, now)

    return role
  })
}

export function updateRoleWithPermissionsRepository(
  id: number,
  data: {
    key: string
    name: string
    description: string | null
  },
  permissionIds: number[]
) {
  const now = new Date()

  return db.transaction((tx) => {
    const role = tx
      .update(roles)
      .set({
        key: data.key,
        name: data.name,
        description: data.description,
        updatedAt: now,
      })
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
      .returning()
      .get()

    if (!role) return null

    tx.delete(rolePermissions)
      .where(eq(rolePermissions.roleId, id))
      .run()

    insertRolePermissions(tx, id, permissionIds, now)

    return role
  })
}

function insertRolePermissions(
  tx: DbTx,
  roleId: number,
  permissionIds: number[],
  now: Date
) {
  const uniqueIds = Array.from(new Set(permissionIds))

  if (uniqueIds.length === 0) return

  tx.insert(rolePermissions)
    .values(
      uniqueIds.map((permissionId) => ({
        roleId,
        permissionId,
        createdAt: now,
      }))
    )
    .run()
}

export function softDeleteRoleRepository(id: number) {
  const now = new Date()

  return db.transaction((tx) => {
    const role = tx
      .update(roles)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(roles.id, id), isNull(roles.deletedAt)))
      .returning()
      .get()

    if (!role) return null

    tx.delete(rolePermissions)
      .where(eq(rolePermissions.roleId, id))
      .run()

    return role
  })
}

export async function getRolePermissionKeysRepository(
  roleIds: number[]
): Promise<Array<{ roleId: number; permissionKey: string }>> {
  if (roleIds.length === 0) return []

  return db
    .select({
      roleId: rolePermissions.roleId,
      permissionKey: permissions.key,
    })
    .from(rolePermissions)
    .innerJoin(
      permissions,
      eq(permissions.id, rolePermissions.permissionId)
    )
    .where(inArray(rolePermissions.roleId, roleIds))
}

export async function getActiveUserIdsForRoleRepository(
  roleId: number
): Promise<number[]> {
  const rows = await db
    .selectDistinct({ userId: userRoles.userId })
    .from(userRoles)
    .where(
      and(
        eq(userRoles.roleId, roleId),
        eq(userRoles.isActive, true)
      )
    )

  return rows.map((row) => row.userId)
}

export function deleteSessionsForUsersRepository(userIds: number[]) {
  if (userIds.length === 0) return

  db.delete(sessions)
    .where(inArray(sessions.userId, userIds))
    .run()
}

/* ==========================================================================
   STAFF LIST / DETAIL
   ========================================================================== */

function activeRoleCountSql() {
  return sql<number>`(
    SELECT COUNT(*) FROM user_roles ur
    WHERE ur.user_id = "users"."id" AND ur.is_active = 1
  )`
}

function activeRoleNamesSql() {
  return sql<string | null>`(
    SELECT GROUP_CONCAT(r.name, '||') FROM user_roles ur
    INNER JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = "users"."id"
      AND ur.is_active = 1
      AND r.deleted_at IS NULL
  )`
}

export async function getStaffListRepository(query: StaffListQuery) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 1), 50)

  const activeRoleCount = activeRoleCountSql()
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(like(users.name, term), like(users.email, term)) as SQL
    )
  }

  if (query.status === "active") {
    conditions.push(
      sql`${staffProfiles.isActive} = 1 AND ${activeRoleCount} > 0`
    )
  } else if (query.status === "inactive") {
    conditions.push(
      sql`(${staffProfiles.isActive} = 0 OR ${activeRoleCount} = 0)`
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      userActive: users.isActive,
      staffActive: staffProfiles.isActive,
      roleNames: activeRoleNamesSql(),
      activeRoleCount,
      createdAt: users.createdAt,
    })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(where)
    .orderBy(users.name, users.id)
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(where)

  return {
    rows: rows.map((row) => {
      const count = Number(row.activeRoleCount ?? 0)

      return {
        id: row.id,
        name: row.name,
        email: row.email,
        isActive: Boolean(row.userActive),
        profileActive: Boolean(row.staffActive),
        staffActive: Boolean(row.staffActive) && count > 0,
        roleNames: row.roleNames
          ? row.roleNames.split("||").filter(Boolean)
          : [],
        createdAt: row.createdAt,
      }
    }),
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getStaffCandidatesRepository(
  search: string
): Promise<StaffCandidate[]> {
  const term = `%${search.trim()}%`

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
      orderCount: sql<number>`(
        SELECT COUNT(*) FROM orders o WHERE o.user_id = "users"."id"
      )`,
      totalSpent: sql<number>`(
        SELECT COALESCE(SUM(o.total), 0) FROM orders o
        WHERE o.user_id = "users"."id"
          AND o.status IN ('paid','processing','shipped','delivered')
      )`,
    })
    .from(users)
    .where(
      and(
        eq(users.role, "user"),
        sql`NOT EXISTS (
          SELECT 1 FROM staff_profiles sp WHERE sp.user_id = "users"."id"
        )`,
        or(like(users.name, term), like(users.email, term))
      )
    )
    .orderBy(users.name, users.id)
    .limit(10)

  return rows.map((row) => ({
    ...row,
    orderCount: Number(row.orderCount ?? 0),
    totalSpent: Number(row.totalSpent ?? 0),
  }))
}

export async function getStaffDetailRepository(
  userId: number
): Promise<StaffDetail | null> {
  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  const user = userRows[0]
  if (!user) return null

  const staffRows = await db
    .select({
      isActive: staffProfiles.isActive,
      createdAt: staffProfiles.createdAt,
    })
    .from(staffProfiles)
    .where(eq(staffProfiles.userId, userId))
    .limit(1)

  const staff = staffRows[0] ?? null

  const historyRows = await db
    .select({
      id: userRoles.id,
      roleId: roles.id,
      roleKey: roles.key,
      roleName: roles.name,
      isActive: userRoles.isActive,
      assignedAt: userRoles.assignedAt,
      assignedBy: userRoles.assignedBy,
      revokedAt: userRoles.revokedAt,
      revokedBy: userRoles.revokedBy,
    })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId))
    .orderBy(desc(userRoles.assignedAt), desc(userRoles.id))

  const displayUserIds = Array.from(
    new Set(
      historyRows
        .flatMap((row) => [row.assignedBy, row.revokedBy])
        .filter((value): value is number => typeof value === "number")
    )
  )

  const displayNames = new Map<number, string>()

  if (displayUserIds.length > 0) {
    const nameRows = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(inArray(users.id, displayUserIds))

    for (const row of nameRows) {
      displayNames.set(row.id, row.name)
    }
  }

  const history: StaffAssignmentHistoryItem[] = historyRows.map((row) => ({
    id: row.id,
    roleId: row.roleId,
    roleKey: row.roleKey,
    roleName: row.roleName,
    isActive: Boolean(row.isActive),
    assignedAt: row.assignedAt,
    assignedByName: row.assignedBy
      ? displayNames.get(row.assignedBy) ?? null
      : null,
    revokedAt: row.revokedAt,
    revokedByName: row.revokedBy
      ? displayNames.get(row.revokedBy) ?? null
      : null,
  }))

  return {
    user: {
      ...user,
      isActive: Boolean(user.isActive),
    },
    staff: {
      isStaff: Boolean(staff),
      isActive: Boolean(staff?.isActive),
      createdAt: staff?.createdAt ?? null,
    },
    activeRoleIds: history
      .filter((item) => item.isActive)
      .map((item) => item.roleId),
    history,
  }
}

/* ==========================================================================
   STAFF MUTATIONS
   ========================================================================== */

function syncLegacyRole(tx: DbTx, userId: number, staffActive: boolean) {
  const activeRoles = tx
    .select({ isSuperAdmin: roles.isSuperAdmin })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.isActive, true),
        isNull(roles.deletedAt)
      )
    )
    .all()

  const legacyRole = !staffActive
    ? "user"
    : activeRoles.some((role) => role.isSuperAdmin)
      ? "super_admin"
      : activeRoles.length > 0
        ? "admin"
        : "user"

  tx.update(users)
    .set({ role: legacyRole })
    .where(eq(users.id, userId))
    .run()
}

export function assignStaffRolesRepository(
  input: { userId: number; roleIds: number[] },
  actorId: number
) {
  const now = new Date()

  return db.transaction((tx) => {
    let profile = tx
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.userId, input.userId))
      .get()

    if (!profile) {
      profile = tx
        .insert(staffProfiles)
        .values({
          userId: input.userId,
          isActive: true,
          createdBy: actorId,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get()
    }

    const current = tx
      .select()
      .from(userRoles)
      .where(
        and(
          eq(userRoles.userId, input.userId),
          eq(userRoles.isActive, true)
        )
      )
      .all()

    const currentIds = new Set(current.map((row) => row.roleId))
    const desiredIds = new Set(input.roleIds)

    const added: number[] = []
    const removed: number[] = []

    for (const roleId of desiredIds) {
      if (!currentIds.has(roleId)) {
        added.push(roleId)
      }

      const existing = tx
        .select()
        .from(userRoles)
        .where(
          and(
            eq(userRoles.userId, input.userId),
            eq(userRoles.roleId, roleId)
          )
        )
        .get()

      if (existing) {
        tx.update(userRoles)
          .set({
            isActive: true,
            assignedBy: actorId,
            assignedAt: now,
            revokedBy: null,
            revokedAt: null,
            updatedAt: now,
          })
          .where(eq(userRoles.id, existing.id))
          .run()
      } else {
        tx.insert(userRoles)
          .values({
            userId: input.userId,
            roleId,
            isActive: true,
            assignedBy: actorId,
            assignedAt: now,
            updatedAt: now,
          })
          .run()
      }
    }

    for (const roleId of currentIds) {
      if (!desiredIds.has(roleId)) {
        removed.push(roleId)

        tx.update(userRoles)
          .set({
            isActive: false,
            revokedBy: actorId,
            revokedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(userRoles.userId, input.userId),
              eq(userRoles.roleId, roleId)
            )
          )
          .run()
      }
    }

    syncLegacyRole(tx, input.userId, profile.isActive)

    // Permission changes take effect immediately on every device.
    tx.delete(sessions).where(eq(sessions.userId, input.userId)).run()

    return {
      added,
      removed,
      staffActive: profile.isActive,
    }
  })
}

export function setStaffActiveRepository(
  userId: number,
  isActive: boolean
) {
  const now = new Date()

  return db.transaction((tx) => {
    const profile = tx
      .update(staffProfiles)
      .set({ isActive, updatedAt: now })
      .where(eq(staffProfiles.userId, userId))
      .returning()
      .get()

    if (!profile) return null

    syncLegacyRole(tx, userId, isActive)

    tx.delete(sessions).where(eq(sessions.userId, userId)).run()

    return profile
  })
}

export async function getSuperAdminUserIdsRepository(): Promise<number[]> {
  const rows = await db
    .selectDistinct({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(staffProfiles, eq(staffProfiles.userId, userRoles.userId))
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(
      and(
        eq(userRoles.isActive, true),
        eq(roles.isSuperAdmin, true),
        isNull(roles.deletedAt),
        eq(staffProfiles.isActive, true),
        eq(users.isActive, true)
      )
    )

  return rows.map((row) => row.userId)
}

export async function isActiveSuperAdminRepository(
  userId: number
): Promise<boolean> {
  const rows = await db
    .select({ id: userRoles.id })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(staffProfiles, eq(staffProfiles.userId, userRoles.userId))
    .innerJoin(users, eq(users.id, userRoles.userId))
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.isActive, true),
        eq(roles.isSuperAdmin, true),
        isNull(roles.deletedAt),
        eq(staffProfiles.isActive, true),
        eq(users.isActive, true)
      )
    )
    .limit(1)

  return rows.length > 0
}

/* ==========================================================================
   AUDIT
   ========================================================================== */

export function writeRbacAuditRepository(input: {
  actorId: number
  action: string
  entity: string
  entityId?: number | null
  description: string
  metadata?: Record<string, unknown>
}) {
  return db
    .insert(adminLogs)
    .values({
      adminId: input.actorId,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      description: input.description,
      metadata: input.metadata
        ? JSON.stringify(input.metadata)
        : null,
      createdAt: new Date(),
    })
    .run()
}
