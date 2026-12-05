import { db } from "@/db"
import {
    media,
    permissions,
    rolePermissions,
    roles,
    sessions,
    staffProfiles,
    userRoles,
    users,
} from "@/db/schema"
import { and, eq, isNull, ne } from "drizzle-orm"
import type { SafeUser, SafeUserRole } from "./types"


/**
 * Loads the user together with the effective database-driven RBAC context.
 * Authorization never trusts the legacy `users.role` column.
 */
export const findUserById = async (id: number): Promise<SafeUser | null> => {
    const user = await db
        .select({
            id: users.id,
            name: users.name,
            email: users.email,
            phone: users.phone,
            role: users.role,
            wallet: users.wallet,
            isActive: users.isActive,
            avatarUrl: media.url,
            createdAt: users.createdAt,
        })
        .from(users)
        .leftJoin(media, eq(media.id, users.avatarMediaId))
        .where(eq(users.id, id))
        .limit(1)
        .then((rows) => rows[0] ?? null)

    if (!user) return null

    const [staffRow, assignmentRows] = await Promise.all([
        db
            .select({ isActive: staffProfiles.isActive })
            .from(staffProfiles)
            .where(eq(staffProfiles.userId, id))
            .limit(1)
            .then((rows) => rows[0] ?? null),

        db
            .select({
                roleId: roles.id,
                roleKey: roles.key,
                roleName: roles.name,
                roleIsSuperAdmin: roles.isSuperAdmin,
                permissionKey: permissions.key,
            })
            .from(userRoles)
            .innerJoin(roles, eq(roles.id, userRoles.roleId))
            .leftJoin(
                rolePermissions,
                eq(rolePermissions.roleId, roles.id)
            )
            .leftJoin(
                permissions,
                eq(permissions.id, rolePermissions.permissionId)
            )
            .where(
                and(
                    eq(userRoles.userId, id),
                    eq(userRoles.isActive, true),
                    isNull(roles.deletedAt)
                )
            ),
    ])

    const roleMap = new Map<number, SafeUserRole>()

    for (const row of assignmentRows) {
        if (!roleMap.has(row.roleId)) {
            roleMap.set(row.roleId, {
                id: row.roleId,
                key: row.roleKey,
                name: row.roleName,
                isSuperAdmin: Boolean(row.roleIsSuperAdmin),
            })
        }
    }

    const isStaff = Boolean(staffRow) || assignmentRows.length > 0
    const staffActive = staffRow
        ? Boolean(staffRow.isActive)
        : assignmentRows.length > 0

    const roleList = Array.from(roleMap.values())
    const isSuperAdmin =
        staffActive && roleList.some((role) => role.isSuperAdmin)

    let permissionKeys: string[] = []

    if (staffActive) {
        if (isSuperAdmin) {
            const rows = await db
                .select({ key: permissions.key })
                .from(permissions)
                .orderBy(permissions.sortOrder, permissions.id)

            permissionKeys = rows.map((row) => row.key)
        } else {
            permissionKeys = Array.from(
                new Set(
                    assignmentRows
                        .map((row) => row.permissionKey)
                        .filter(
                            (key): key is string =>
                                typeof key === "string" && key.length > 0
                        )
                )
            )
        }
    }

    return {
        ...user,
        roles: staffActive ? roleList : [],
        permissions: permissionKeys,
        isSuperAdmin,
        isStaff,
        staffActive,
    }
}


export const findUserByEmail = async(email :string)=>
    await db.query.users.findFirst({
        where:(user,{eq})=> eq(user.email , email)
    })


export const findSession = async (sessionsId:string)=> 
    db.query.sessions.findFirst({
        where:(s ,{eq})=> eq(s.sessionId , sessionsId)
    })

export const findSessionWithUser = async (sessionsId:string)=>
    db.query.sessions.findFirst({
        where:(s , {eq})=>eq(s.sessionId , sessionsId),
        with:{
            user:true
        }
    })



export const createUser = async (data :{
    name: string,
    email: string,
    passwordHash : string,
} ) =>
    await db.insert(users)
    .values(data).returning() 




export const createSession = async (data:{
    sessionId:string,
    userId:number,
    expiresAt:Date
})=>{ await db.insert(sessions).values(data)

}

export const deleteSession= async (sessionsId:string)=>
     db.delete(sessions)
    .where(eq(sessions.sessionId , sessionsId))


export const deleteOtherSessions = async (
    userId: number,
    currentSessionId: string
) =>
    db
        .delete(sessions)
        .where(
            and(
                eq(sessions.userId, userId),
                ne(sessions.sessionId, currentSessionId)
            )
        )



export const upDateUser = async (data:Partial<{
    id : number,
    name:string,
    email:string,
    phone:string | null,
    passwordHash:string,
    wallet:number
}>)=>{
    if (!data.id) return undefined

    const setData: Partial<{
        name: string
        email: string
        phone: string | null
        passwordHash: string
        wallet: number
    }> = {}

    if (data.name !== undefined) setData.name = data.name
    if (data.email !== undefined) setData.email = data.email
    if (data.phone !== undefined) setData.phone = data.phone
    if (data.passwordHash !== undefined) setData.passwordHash = data.passwordHash
    if (data.wallet !== undefined) setData.wallet = data.wallet

    return await db
        .update(users)
        .set(setData)
        .where(eq(users.id, data.id))
        .returning()
}