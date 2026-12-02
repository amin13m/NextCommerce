import { db } from "@/db"
import { media, sessions, users } from "@/db/schema"
import { and, eq, ne } from "drizzle-orm"


export const findUserById = async(id :number)=>
    await db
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