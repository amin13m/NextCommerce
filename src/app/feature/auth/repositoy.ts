import { db } from "@/db"
import { sessions, users } from "@/db/schema"
import { eq } from "drizzle-orm"


export const findUserById = async(id :number)=>
    await db.query.users.findFirst({
        where:(user,{eq})=> eq(user.id , id)
    })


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



export const upDateUser = async (data:Partial<{
    id : number,
    name:string,
    email:string,
    passwordHash:string,
    wallet:number
}>)=>{
    const setData = {
        name:data.name,
        email:data.email,
        passwordHash:data.passwordHash,
        wallet:data.wallet
    }

    return data.id && await db.update(users).set(setData).where(eq(users.id , data.id)).returning()
}