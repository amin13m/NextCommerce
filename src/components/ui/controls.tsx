import {
	InputHTMLAttributes,
	SelectHTMLAttributes,
	TextareaHTMLAttributes,
	ReactNode
} from "react"

import { cn } from "@/lib/utils"



/* ================= TEXTAREA ================= */


interface TextareaProps
extends TextareaHTMLAttributes<HTMLTextAreaElement>{

	error?:boolean

}



export function Textarea({

	error=false,

	className,

	...props

}:TextareaProps){


	return(

		<textarea

			{...props}

			aria-invalid={error}

			className={cn(
				"min-h-32 w-full resize-y rounded-xl border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 focus:ring-offset-1 focus:ring-offset-background disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 sm:min-h-28",
				error
					? "border-destructive focus:border-destructive focus:ring-destructive/25"
					: "border-border-strong",
				className
			)}

		/>

	)

}





/* ================= SELECT ================= */


interface SelectProps
extends SelectHTMLAttributes<HTMLSelectElement>{

	children:ReactNode

	error?:boolean

}



export function Select({

	children,

	error=false,

	className,

	...props

}:SelectProps){


	return(

		<select

			{...props}

			aria-invalid={error}

			className={cn(
				"h-12 w-full rounded-xl border bg-card px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 focus:ring-offset-1 focus:ring-offset-background disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 sm:h-11",
				error
					? "border-destructive focus:border-destructive focus:ring-destructive/25"
					: "border-border-strong",
				className
			)}

		>

			{children}

		</select>

	)

}





/* ================= CHECKBOX ================= */


interface CheckboxProps
extends InputHTMLAttributes<HTMLInputElement>{



	label?:string


}



export function Checkbox({

	label,

	className,

	...props

}:CheckboxProps){


	return(

		<label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-foreground">

			<input

				{...props}

				type="checkbox"

				className={cn(
					"h-5 w-5 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
					className
				)}

			/>


			{label && (
				<span>
					{label}
				</span>
			)}

		</label>

	)

}





/* ================= FILE INPUT ================= */


interface FileInputProps
extends InputHTMLAttributes<HTMLInputElement>{

	error?:boolean

}



export function FileInput({

	error=false,

	className,

	...props
}:FileInputProps){


	return(

		<input

			{...props}

			type="file"

			aria-invalid={error}

			className={cn(
				"h-12 w-full cursor-pointer rounded-xl border bg-card px-4 py-2 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25 focus:ring-offset-1 focus:ring-offset-background file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:h-11",
				error
					? "border-destructive focus:border-destructive focus:ring-destructive/25"
					: "border-border-strong",
				className
			)}

		/>

	)

}