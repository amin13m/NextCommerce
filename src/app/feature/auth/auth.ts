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


export async function requireAdmin() {
    const user = await requireUser()
    if( user.role === "admin" ) return user
    if( user.role === "super_admin" ) return user

    forbidden()
}


/**
 * Audit-log access is intentionally stricter than ordinary admin access.
 * Every server-side read and mutation must call this boundary independently.
 */
export async function requireSuperAdmin() {
    const user = await requireUser()

    if (user.role !== "super_admin") {
        forbidden()
    }

    return user
}
