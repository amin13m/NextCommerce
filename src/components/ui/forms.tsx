import { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Label } from "./primitives"



interface FormFieldProps{
	label:string
	htmlFor?:string
	description?:string
	error?:string
	required?:boolean
	className?:string
	children:ReactNode
}



export function FormField({
	label,
	htmlFor,
	description,
	error,
	required=false,
	className,
	children
}:FormFieldProps){

	return(
		<div className={cn(
			"space-y-3 sm:space-y-2",
			className
		)}>


			<Label
				htmlFor={htmlFor}
				className="text-sm sm:text-sm"
			>

				{label}

				{required && (
					<span className="mr-1 text-destructive">
						*
					</span>
				)}

			</Label>



			{description && (
				<p className="text-sm text-muted-foreground">
					{description}
				</p>
			)}



			{children}



			<FormMessage
				message={error}
			/>


		</div>
	)
}





interface FormMessageProps{
	message?:string
	type?:
		| "error"
		| "success"
		| "info"
}



export function FormMessage({
	message,
	type="error"
}:FormMessageProps){


	if(!message){
		return null
	}


	const variants={

		error:
			"border-destructive/20 bg-destructive/10 text-destructive",

		success:
			"border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400",

		info:
			"border-primary/20 bg-primary/10 text-primary"

	}



	return(
		<p
			role={type === "error" ? "alert" : "status"}
			className={cn(
				"rounded-xl border px-3 py-2 text-sm",
				variants[type]
			)}
		>
			{message}
		</p>
	)
}



interface FormNotificationProps{
	message:string
	type?:
		| "error"
		| "success"
		| "info"
}


export function FormNotification({
	message,
	type="error"
}:FormNotificationProps){


	const variants={

		error:
			"border-destructive/20 bg-destructive/10 text-destructive",

		success:
			"border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400",

		info:
			"border-primary/20 bg-primary/10 text-primary"

	}


	return(
		<p
			role={type === "error" ? "alert" : "status"}
			aria-live="polite"
			className={cn(
				"form-notification w-fit max-w-full rounded-xl border px-3 py-2 text-right text-sm",
				variants[type]
			)}
		>
			{message}
		</p>
	)
}