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

import { UserLogin } from "../../actions/login"



const initialState = {
	error: ""
}



interface LoginFormProps {
	nextPath?: string
}

export default function LoginForm({
	nextPath,
}: LoginFormProps) {

	const [
		state,
		action,
		isPending
	] = useActionState(
		UserLogin,
		initialState
	)



	return (
		<AuthCard
			title="ورود"
			description="وارد حساب کاربری خود شوید"
		>


			<form
				action={action}
				className="space-y-5"
			>
				{nextPath && (
					<input
						type="hidden"
						name="next"
						value={nextPath}
					/>
				)}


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
					{!isPending && "ورود"}
				</Button>




				<p className="text-center text-sm text-muted-foreground">

					حساب ندارید؟

					<Link
						href="/register"
						className="mr-2 text-primary hover:underline"
					>
						ثبت نام
					</Link>

				</p>


			</form>


		</AuthCard>
	)
}