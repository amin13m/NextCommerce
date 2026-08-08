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
			"border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400"

	}



	return(
		<p
			role="alert"
			className={cn(
				"rounded-xl border px-3 py-2 text-sm",
				variants[type]
			)}
		>
			{message}
		</p>
	)

}