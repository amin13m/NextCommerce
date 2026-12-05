import { cache } from "react";
import { cookies } from "next/headers";
import { deleteSession, findSession, findUserById } from "./repositoy";
import { redirect } from "next/navigation";
import forbidden from "./permission";
import type { SafeUser } from "./types";





async function getCurrentUserUncached(): Promise<SafeUser | null> {
    const cookieStore = await cookies()

    const sessionId = cookieStore.get("session_id")?.value
    if (!sessionId) return null

    const session = await findSession(sessionId)

    if (!session || session.expiresAt < new Date()) {
        if (session) {
            await deleteSession(sessionId)
        }
        return null
    }

    const user = await findUserById(session.userId)

    if (!user) return null

    /**
     * Deactivated accounts must lose access immediately, even if an old
     * cookie still points at a cached session.
     */
    if (!user.isActive) {
        await deleteSession(sessionId)
        return null
    }

    return user
}


/**
 * Deduplicate auth lookups between the root layout, Navbar and pages while a
 * single request is being rendered.
 */
export const getCurrentUser = cache(getCurrentUserUncached)


export async function requireUser(next?: string) {
    const user = await getCurrentUser()

    if (!user) {
        redirect(
            next
                ? `/login?next=${encodeURIComponent(next)}`
                : "/login"
        )
    }

    return user
}


/**
 * Any active staff member with at least one effective permission may enter the
 * admin panel. The specific page/action boundary still checks permissions.
 */
export async function requireAdmin() {
    const user = await requireUser()

    if (!user.isStaff || !user.staffActive) {
        forbidden()
    }

    if (user.isSuperAdmin) return user

    if (user.roles.length === 0 || user.permissions.length === 0) {
        forbidden()
    }

    return user
}


export function hasPermission(user: SafeUser, permission: string) {
    return user.isSuperAdmin || user.permissions.includes(permission)
}


/**
 * Centralized permission boundary. Every sensitive Server Action, API route
 * and mutation service must call this independently of UI visibility.
 */
export async function requirePermission(permission: string) {
    const user = await requireAdmin()

    if (!hasPermission(user, permission)) {
        forbidden()
    }

    return user
}


export async function requireAnyPermission(permissions: string[]) {
    const user = await requireAdmin()

    if (!permissions.some((permission) => hasPermission(user, permission))) {
        forbidden()
    }

    return user
}


/**
 * Reserved for the highest-risk operations (role management and audit
 * cleanup). The database super admin role is the only source of this flag.
 */
export async function requireSuperAdmin() {
    const user = await requireAdmin()

    if (!user.isSuperAdmin) {
        forbidden()
    }

    return user
}
