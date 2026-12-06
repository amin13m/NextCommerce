/**
 * Client-safe RBAC helpers.
 *
 * These functions never read cookies or touch the database, so both server
 * guards (feature/auth/auth.ts) and client components can apply the exact same
 * permission rules. Authorization is always based on effective permissions,
 * never on a role name or the legacy `users.role` column.
 */

export type PermissionSubject = {
  isSuperAdmin: boolean
  permissions: readonly string[]
}

/**
 * The read-only permission matrix the server hands to the client UI. It carries
 * permission identifiers only: no secrets, no session data, and no authority —
 * server actions re-resolve permissions on every request.
 */
export type AccessMatrix = {
  permissions: readonly string[]
  isSuperAdmin: boolean
}

export type AdminAccessSubject = PermissionSubject & {
  isStaff: boolean
  staffActive: boolean
}

export function hasPermission(
  user: PermissionSubject,
  permission: string
): boolean {
  return user.isSuperAdmin || user.permissions.includes(permission)
}

export function hasAnyPermission(
  user: PermissionSubject,
  permissions: readonly string[]
): boolean {
  return permissions.some((permission) => hasPermission(user, permission))
}

export function hasAllPermissions(
  user: PermissionSubject,
  permissions: readonly string[]
): boolean {
  return permissions.every((permission) => hasPermission(user, permission))
}

/**
 * Mirrors `requireAdmin`: any active staff member with at least one effective
 * permission may enter the admin panel. A user is never admitted because of a
 * role name alone.
 */
export function canAccessAdminPanel(user: AdminAccessSubject): boolean {
  if (!user.isStaff || !user.staffActive) return false
  if (user.isSuperAdmin) return true
  return user.permissions.length > 0
}

/**
 * Authorization helpers bound to one permission matrix. The client hook and the
 * UI regression test both build from this factory, so "what the button checks"
 * and "what the matrix grants" can never diverge. UI only: never authorization.
 */
export type AccessChecker = {
  matrix: AccessMatrix
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: readonly string[]) => boolean
  hasAllPermissions: (permissions: readonly string[]) => boolean
}

export function createAccess(matrix: AccessMatrix): AccessChecker {
  return {
    matrix,
    hasPermission: (permission) => hasPermission(matrix, permission),
    hasAnyPermission: (permissions) =>
      hasAnyPermission(matrix, permissions),
    hasAllPermissions: (permissions) =>
      hasAllPermissions(matrix, permissions),
  }
}

/** Matrix used when no authenticated staff provider is mounted: deny by default. */
export const EMPTY_ACCESS_MATRIX: AccessMatrix = {
  permissions: [],
  isSuperAdmin: false,
}
