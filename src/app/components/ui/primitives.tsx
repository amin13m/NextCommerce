import { cn } from "@/lib/utils"

import {
	ButtonHTMLAttributes,
	InputHTMLAttributes,
	LabelHTMLAttributes,
	ReactNode
} from "react"



/* ================= BUTTON ================= */
import { Slot } from "@radix-ui/react-slot"


interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "destructive"
  size?: "sm" | "md" | "lg" | "icon"
  loading?: boolean
  asChild?: boolean
  children: ReactNode
}

const variants = {
  primary:
    "bg-primary text-primary-foreground hover:opacity-90",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  outline:
    "border border-border bg-background hover:bg-muted",
  ghost:
    "text-foreground hover:bg-muted",
  destructive:
    "bg-destructive text-destructive-foreground hover:opacity-90",
}

const sizes = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-6 text-base sm:h-11",
  lg: "h-14 px-8 text-base",
  icon: "h-12 w-12",
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  asChild = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      {...(!asChild && { type, disabled: disabled || loading })}
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Spinner />}
          {children}
        </>
      )}
    </Comp>
  )
}
/* ================= INPUT ================= */


interface InputProps extends InputHTMLAttributes<HTMLInputElement>{

	error?:boolean

}



export function Input({

	error=false,

	className,

	...props

}:InputProps){


	return(

		<input

			{...props}

			aria-invalid={error}

			className={cn(
				"h-12 w-full rounded-xl border bg-background px-4 text-base text-foreground placeholder:text-muted-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:h-11",
				error
					? "border-destructive focus-visible:ring-destructive"
					: "border-border",
				className
			)}

		/>

	)

}





/* ================= LABEL ================= */


export function Label({

	className,

	...props

}:LabelHTMLAttributes<HTMLLabelElement>){


	return(

		<label

			{...props}

			className={cn(
				"text-base font-medium text-foreground sm:text-sm",
				className
			)}

		/>

	)

}





/* ================= BADGE ================= */


interface BadgeProps{

	children:ReactNode

	className?:string

	variant?:
		| "primary"
		| "success"
		| "warning"
		| "destructive"

}



export function Badge({

	children,

	className,

	variant="primary"

}:BadgeProps){



	const variants={

		primary:
			"bg-primary/10 text-primary",

		success:
			"bg-green-500/10 text-green-600 dark:text-green-400",

		warning:
			"bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",

		destructive:
			"bg-destructive/10 text-destructive"

	}



	return(

		<span

			className={cn(
				"inline-flex items-center rounded-full px-3 py-1 text-sm font-medium",
				variants[variant],
				className
			)}

		>

			{children}

		</span>

	)

}





/* ================= AVATAR ================= */


interface AvatarProps{

	name:string

	className?:string

}



export function Avatar({

	name,

	className

}:AvatarProps){


	return(

		<div

			aria-label={name}

			className={cn(
				"flex h-11 w-11 items-center justify-center rounded-full bg-primary text-base font-medium text-primary-foreground sm:h-10 sm:w-10",
				className
			)}

		>

			{name.charAt(0).toUpperCase()}

		</div>

	)

}





/* ================= SEPARATOR ================= */


export function Separator({

	className

}:{
	className?:string
}){


	return(

		<div

			role="separator"

			className={cn(
				"h-px w-full bg-border",
				className
			)}

		/>

	)

}





/* ================= SPINNER ================= */


export function Spinner({

	className

}:{
	className?:string
}){


	return(

		<span

			role="status"

			aria-label="Loading"

			className={cn(
				"h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent",
				className
			)}

		/>

	)

}