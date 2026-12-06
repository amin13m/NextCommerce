"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"

import {
  createAccess,
  EMPTY_ACCESS_MATRIX,
  type AccessChecker,
  type AccessMatrix,
} from "../access"

/**
 * Read-only UI permission matrix.
 *
 * The server resolves the actor's effective permissions (`findUserById`) on
 * every request and the admin layout passes the identifiers down through this
 * provider. It exists so client controls can render the right enabled/disabled
 * state without calling the server first.
 *
 * SECURITY: this context is for rendering only. Server actions and services
 * never read it, and a tampered client-side matrix cannot grant anything.
 */
const PermissionContext = createContext<AccessMatrix>(EMPTY_ACCESS_MATRIX)

export function PermissionProvider({
  permissions,
  isSuperAdmin,
  children,
}: {
  permissions: string[]
  isSuperAdmin: boolean
  children: ReactNode
}) {
  const matrix = useMemo<AccessMatrix>(
    () => ({ permissions, isSuperAdmin }),
    [permissions, isSuperAdmin]
  )

  return (
    <PermissionContext.Provider value={matrix}>
      {children}
    </PermissionContext.Provider>
  )
}

/** Raw matrix, for code that needs the permission list itself. */
export function useAccessMatrix(): AccessMatrix {
  return useContext(PermissionContext)
}

/** Central UI permission helpers: hasPermission / hasAnyPermission / hasAllPermissions. */
export function useAccess(): AccessChecker {
  const matrix = useContext(PermissionContext)

  return useMemo(() => createAccess(matrix), [matrix])
}

export function useHasPermission(permission: string): boolean {
  const access = useAccess()
  return access.hasPermission(permission)
}
