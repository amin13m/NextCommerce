"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import { logout } from "../service"
import { redirect } from "next/navigation"



export async function UserLogout() {
    const cookieStore =await cookies()
    const sessionId = cookieStore.get("session_id")?.value

    if(sessionId) await logout(sessionId)

    cookieStore.delete("session_id")

    revalidatePath("/", "layout")

    redirect("/")
    
}