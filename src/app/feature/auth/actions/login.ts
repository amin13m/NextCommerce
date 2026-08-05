"use server"

import { login } from "../service"
import { redirect } from "next/navigation"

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

	redirect("/")
}

