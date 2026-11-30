
import { cn } from "@/lib/utils"

import {
	ButtonHTMLAttributes,
	InputHTMLAttributes,
	LabelHTMLAttributes,
	ReactNode
} from "react"

import { Slot } from "@radix-ui/react-slot"
import { ChevronLeft } from "lucide-react"

import { motion } from "./motion"


/* ================= BUTTON ================= */

interface ButtonProps
	extends ButtonHTMLAttributes<HTMLButtonElement> {

	variant?:
		| "primary"
		| "secondary"
		| "outline"
		| "ghost"
		| "destructive"

	size?:
		| "sm"
		| "md"
		| "lg"
		| "icon"

	loading?: boolean

	asChild?: boolean

	children: ReactNode
}


const variants = {

	primary:
		"bg-primary text-primary-foreground hover:bg-primary-hover",

	secondary:
		"bg-secondary text-secondary-foreground hover:bg-secondary/80",

	outline:
		"border border-border bg-card text-foreground hover:border-border-strong hover:bg-muted",

	ghost:
		"text-foreground hover:bg-muted",

	destructive:
		"bg-destructive text-destructive-foreground hover:bg-danger-strong"

}


const sizes = {

	sm:
		"h-10 px-4 text-sm",

	md:
		"h-12 px-6 text-base sm:h-11",

	lg:
		"h-14 px-8 text-base",

	icon:
		"h-12 w-12"

}


/*
|--------------------------------------------------------------------------
| Button Motion
|--------------------------------------------------------------------------
|
| افکت‌ها روی pseudo-element اجرا می‌شوند.
| محتوای Button با relative + z-10 همیشه بالای آن قرار دارد.
|
*/

const buttonMotion = {

	primary:
		`${motion.button.shine} ${motion.button.lift}`,

	secondary:
		motion.button.lift,

	outline:
		`${motion.button.fill} ${motion.button.lift}`,

	ghost:
		motion.transition.fast,

	destructive:
		`${motion.button.shine} ${motion.button.lift}`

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


	const Comp = asChild
		? Slot
		: "button"


	return (

		<Comp

			{...(!asChild && {
				type,
				disabled: disabled || loading
			})}

			{...props}

			className={cn(

				/*
				|--------------------------------------------------------------------------
				| Base
				|--------------------------------------------------------------------------
				*/

				"relative inline-flex items-center justify-center gap-2 rounded-xl font-medium",

				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",

				"disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",

				"select-none",

				/*
				|--------------------------------------------------------------------------
				| Motion safety
				|--------------------------------------------------------------------------
				*/

				"motion-reduce:transition-none motion-reduce:before:transition-none",

				/*
				|--------------------------------------------------------------------------
				| Variants
				|--------------------------------------------------------------------------
				*/

				variants[variant],

				/*
				|--------------------------------------------------------------------------
				| Sizes
				|--------------------------------------------------------------------------
				*/

				sizes[size],

				/*
				|--------------------------------------------------------------------------
				| Variant motion
				|--------------------------------------------------------------------------
				*/

				buttonMotion[variant],

				/*
				|--------------------------------------------------------------------------
				| Shine / Fill layer
				|--------------------------------------------------------------------------
				|
				| فقط خود pseudo-element بریده می‌شود.
				| محتوای Button به دلیل z-index بالاتر دیده می‌شود.
				|
				*/

				(variant === "primary" ||
					variant === "destructive" ||
					variant === "outline") &&
					"overflow-hidden",

				className

			)}

		>

			{/*

				محتوای واقعی دکمه همیشه بالای motion layer قرار می‌گیرد.

			*/}

			<span
				className="relative z-10 inline-flex items-center justify-center gap-2"
			>

				{loading && (
					<Spinner className="h-4 w-4" />
				)}

				{children}

			</span>

		</Comp>

	)

}


/* ================= INPUT ================= */
import {
  forwardRef,
} from "react"


interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      error = false,
      className,
      ...props
    },
    ref
  ) {
    return (
      <input
        ref={ref}
        {...props}
        aria-invalid={error}
        className={cn(
          "h-12 w-full rounded-xl border bg-card px-4 text-base",
          "text-foreground placeholder:text-muted-foreground",
          "outline-none",
          "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
          motion.input.focus,
          error
            ? "border-destructive focus:border-destructive focus:ring-destructive/25"
            : "border-border-strong focus:border-primary focus:ring-primary/25",
          className
        )}
      />
    )
  }
)


/* ================= LABEL ================= */


export function Label({

	className,

	...props

}: LabelHTMLAttributes<HTMLLabelElement>) {


	return (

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


interface BadgeProps {

	children: ReactNode

	className?: string

	variant?:
		| "primary"
		| "success"
		| "warning"
		| "destructive"

}


export function Badge({

	children,

	className,

	variant = "primary"

}: BadgeProps) {


	const variants = {

		primary:
			"bg-primary-soft text-primary-strong",

		success:
			"bg-success-soft text-success-strong",

		warning:
			"bg-warning-soft text-warning-strong",

		destructive:
			"bg-danger-soft text-danger-strong"

	}


	return (

		<span

			className={cn(

				"inline-flex items-center rounded-full px-3 py-1 text-sm font-medium",

				motion.transition.fast,

				"hover:scale-[1.02]",

				"motion-reduce:hover:scale-100",

				variants[variant],

				className

			)}

		>

			{children}

		</span>

	)

}


/* ================= AVATAR ================= */


interface AvatarProps {

	name: string

	className?: string

}


export function Avatar({

	name,

	className

}: AvatarProps) {


	return (

		<div

			aria-label={name}

			className={cn(

				"flex h-11 w-11 items-center justify-center rounded-full",

				"bg-primary text-base font-medium text-primary-foreground",

				motion.transition.fast,

				"hover:scale-105",

				"motion-reduce:hover:scale-100",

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

}: {

	className?: string

}) {


	return (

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

}: {

	className?: string

}) {


	return (

		<span

			role="status"

			aria-label="Loading"

			className={cn(

				"inline-block shrink-0",

				"h-5 w-5",

				"animate-spin",

				"rounded-full",

				"border-2 border-current",

				"border-t-transparent",

				"motion-reduce:animate-none",

				className

			)}

		/>

	)

}


/* ================= MENU LINK ================= */


interface MenuLinkProps {

	href: string

	icon: React.ComponentType<{
		className?: string
	}>

	label: string

	onClick: () => void

}


export function MenuLink({

	href,

	icon: Icon,

	label,

	onClick

}: MenuLinkProps) {


	return (

		<a

			href={href}

			onClick={onClick}

			className={cn(

				"flex items-center justify-between rounded-xl px-3 py-3",

				motion.transition.fast,

				"hover:bg-muted",

				"hover:px-4",

				"focus-visible:outline-none",

				"focus-visible:ring-2 focus-visible:ring-primary"

			)}

		>

			<div className="flex items-center gap-3">

				<Icon

					className={cn(

						"h-5 w-5 text-muted-foreground",

						motion.icon.scale

					)}

				/>

				<span className="font-medium">

					{label}

				</span>

			</div>


			<ChevronLeft

				className={cn(

					"h-4 w-4 text-muted-foreground",

					motion.icon.rotate,

					"rtl:rotate-180",

					"group-hover:translate-x-0.5"

				)}

			/>

		</a>

	)

}
