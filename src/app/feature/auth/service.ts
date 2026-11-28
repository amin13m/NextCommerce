
import { createSession, createUser, deleteSession, findSessionWithUser, findUserByEmail, upDateUser } from "./repositoy";
import { hashPassword, verifyPassword } from "./password";
import { getSessionExpiry, getSessionId } from "./session";
import { loginUserSchema, passwordSchema, registerUserSchema } from "./schema";
import { cookies } from "next/headers";





export async function register(input:unknown) {
    const res = registerUserSchema.safeParse(input)
    if(!res.success) return{success :false , errors: res.error.flatten()}

    const data = res.data

    const existingUser = await findUserByEmail(data.email)
    if(existingUser) return {success :false , massage : "email already exists"}

    const passwordHash = await hashPassword(data.password)
    const user = (await createUser({
        name :data.name,
        email:data.email,
        passwordHash
    }))[0]

    const sessionId = getSessionId()
    const expiresAt = getSessionExpiry()

    const sessionRes = await createSession({
        sessionId:sessionId,
        userId: user.id ,
        expiresAt
    }) as unknown

    (await cookies()).set("session_id",sessionId as string,{
            httpOnly: true,
            secure: false,
            // in production set true    but in dev set false  so the http can send cookie
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 7 // 7 days
    })

    return {success :true , sessionId , user}
}



export async function login(input:unknown) {
    const res = loginUserSchema.safeParse(input)

    if(!res.success) return{success :false , errors: res.error.flatten()}

    const data = res.data

    const existingUser = await findUserByEmail(data.email)
    if(!existingUser) return {success :false , massage : "email does't exists. register first."}

    const validPassword = await verifyPassword(existingUser.passwordHash, data.password)

    if(!validPassword) return {success :false , massage : "wrong password."}

    const sessionId = getSessionId()
    const expiresAt = getSessionExpiry()

    const sessionRes = await createSession({
        sessionId,
        userId: existingUser.id ,
        expiresAt
    }) as unknown

    (await cookies()).set("session_id",sessionId as string,{
            httpOnly: true,
            secure: false,
            // in production set true    but in dev set false  so the http can send cookie
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 7 // 7 days
    })

    return {success :true , sessionId , existingUser}
}


export async function logout(sessionId :string) {
    
    await deleteSession

    return {success :true }
}


export async function changePassword( currentPassword :string , newPassword :string , confirm:string) {

    const sessionId = (await cookies()).get("session_id")?.value
    if(!sessionId) return {success :false , massage : "session_id not found."}
    const session = await findSessionWithUser(sessionId)
    if(!session) return {success :false , massage : "session not found."}
    
    const validPassword = await verifyPassword(session.user.passwordHash, currentPassword)
    if(!validPassword) return {success :false , massage : "wrong current password."}

    if (newPassword !=confirm) return {success :false , massage : "new passwords do not match."}

    let res = passwordSchema.safeParse(newPassword)
    if(!res.success) return{success :false , errors: res.error.flatten()}

    const ParsedNewPassword = res.data

    const newPasswordHash = await hashPassword(ParsedNewPassword) 
    if(!newPasswordHash) return {success :false , massage : "password hash failed."}

    const newUserInfo = await upDateUser({id : session.user?.id , passwordHash : newPasswordHash})
    if(!newUserInfo) return {success :false , massage : "user not found."}

    return {success :true , massage : "password changed successfully" }
}    