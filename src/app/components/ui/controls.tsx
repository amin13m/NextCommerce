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
				"min-h-32 w-full resize-y rounded-xl border bg-background px-4 py-3 text-base text-foreground placeholder:text-muted-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-28",
				error
					? "border-destructive focus-visible:ring-destructive"
					: "border-border",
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
				"h-12 w-full rounded-xl border bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:h-11",
				error
					? "border-destructive focus-visible:ring-destructive"
					: "border-border",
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
					"h-5 w-5 rounded border-border accent-primary",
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
				"h-12 w-full cursor-pointer rounded-xl border bg-background px-4 py-2 text-base text-foreground file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:opacity-90 sm:h-11",
				error
					? "border-destructive"
					: "border-border",
				className
			)}

		/>

	)

}