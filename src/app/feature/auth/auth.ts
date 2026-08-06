import { cookies } from "next/headers";
import { findSession, findUserById } from "./repositoy";
import { notFound, redirect } from "next/navigation";
import forbidden from "./permission";





export async function getCurrentUser() {
    const cookieStore = await cookies()

    const sessionId = cookieStore.get("session_id")?.value
    if (!sessionId) return null

    const session = await findSession(sessionId)
    if (!session || 
        session.expiresAt < new Date()) return null 
    
    const user = await findUserById(session.userId)
    if(!user) return null

    return user
}


export async function requireUser() {
    const user = await getCurrentUser()
    if(!user ) redirect("/login")
    
    return user
}


export async function requireAdmin() {
    const user = await requireUser()
    if( user.role === "admin" ) return user
    if( user.role === "super_admin" ) return user

    forbidden()
}
