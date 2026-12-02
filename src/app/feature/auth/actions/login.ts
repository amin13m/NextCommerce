"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { safeInternalPath } from "@/lib/safe-redirect"
import { login } from "../service"

export type LoginState={
	error?:string
}

export async function UserLogin(
	prevState:LoginState,
	formData:FormData
):Promise<LoginState>{

	const input={
		email:String(formData.get("email")),
		password:String(formData.get("password"))
	}

	const res=await login(input)

	if(!res.success){
		return{
			error:res.massage ?? "ایمیل یا رمز عبور اشتباه است"
		}
	}

	revalidatePath("/", "layout")

	redirect(safeInternalPath(formData.get("next"), "/"))
}
