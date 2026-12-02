"use client"

import Link from "next/link"
import { useActionState } from "react"

import AuthCard from "../AuthCard"

import {
	Button,
	Input,
	FormField,
	FormMessage,
} from "@/components/ui"

import { UserRegister, type RegisterState } from "../../actions/register"



const initialState: RegisterState = {
	error: ""
}



export default function RegisterForm() {

	const [
		state,
		action,
		isPending
	] = useActionState(
		UserRegister,
		initialState
	)


	return (
		<AuthCard
			title="ساخت حساب"
			description="برای خرید سریع‌تر حساب بسازید"
		>

			<form
				action={action}
				className="space-y-5"
			>


				<FormField
					label="نام"
					htmlFor="name"
					required
				>

					<Input
						id="name"
						name="name"
						required
						placeholder="نام کامل"
					/>

				</FormField>



				<FormField
					label="ایمیل"
					htmlFor="email"
					required
				>

					<Input
						id="email"
						name="email"
						type="email"
						required
						placeholder="email@example.com"
					/>

				</FormField>




				<FormField
					label="رمز عبور"
					htmlFor="password"
					required
				>

					<Input
						id="password"
						name="password"
						type="password"
						required
						placeholder="********"
					/>

				</FormField>

				<FormMessage message={state.error}></FormMessage>

				<Button
					type="submit"
					loading={isPending}
					className="w-full"
				>
					{!isPending && "ثبت نام"}
				</Button>



				<p className="text-center text-sm text-muted-foreground">

					حساب دارید؟

					<Link
						href="/login"
						className="mr-2 text-primary hover:underline"
					>
						ورود
					</Link>

				</p>


			</form>


		</AuthCard>
	)
}