'use server'

import { register } from "../service"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export type RegisterState={
	error?:string
}

export async function UserRegister(prevState: RegisterState ,formData:FormData) {
    const input = {
        name:formData.get("name"),
        email:formData.get("email"),
        password: formData.get("password")
    }
    const res = await register(input)

    if(!res.success) 
        if ("errors" in res ){
            return({error:getFirstError(res.errors)})
        }else
            return {error:res.massage ?? "خطا در ثبت نام"}

    revalidatePath("/", "layout")
    redirect("/")
}



function getFirstError(errors: unknown) {
	if (
		typeof errors === "object" &&
		errors !== null &&
		"fieldErrors" in errors
	) {
		const fieldErrors = (errors as {
			fieldErrors?: Record<string, string[] | undefined>
		}).fieldErrors

		if (fieldErrors) {
			for (const key of Object.keys(fieldErrors)) {
				const message = fieldErrors[key]?.[0]
				if (message) return message
			}
		}
	}

	return "اطلاعات وارد شده معتبر نیست"
}





















/*
src/

features/

├── product/
│   ├── actions.ts
│   ├── repository.ts
│   ├── service.ts
│   ├── schema.ts
│   ├── types.ts
│   └── components/
│
├── order/
│   ├── actions.ts
│   ├── repository.ts
│   ├── service.ts
│   ├── schema.ts
│   └── components/
│
├── auth/
│   ├── actions.ts
│   ├── service.ts      bs logic
│   ├── schema.ts
│   └── repository.ts   db c
 */