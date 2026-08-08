import { ReactNode } from "react"
import { cn } from "@/lib/utils"




/* ================= TYPES ================= */

interface BaseProps{
	children:ReactNode
	className?:string
}




/* ================= CARD ================= */

export function Card({
	children,
	className
}:BaseProps){

	return(
		<div
			className={cn(
				"w-full rounded-2xl border border-border bg-card text-card-foreground shadow-sm ",
				className
			)}
		>
			{children}
		</div>
	)
}




/* ================= CARD HEADER ================= */

export function CardHeader({
	children,
	className
}:BaseProps){

	return(
		<div
			className={cn(
				"flex flex-col gap-1.5 border-b border-border p-6",
				className
			)}
		>
			{children}
		</div>
	)
}




/* ================= CARD CONTENT ================= */

export function CardContent({
	children,
	className
}:BaseProps){

	return(
		<div
			className={cn(
				"p-4 sm:p-6",
				className
			)}
		>
			{children}
		</div>
	)
}




/* ================= CARD FOOTER ================= */

export function CardFooter({
	children,
	className
}:BaseProps){

	return(
		<div
			className={cn(
				"flex items-center justify-end border-t border-border p-6",
				className
			)}
		>
			{children}
		</div>
	)
}




/* ================= ALERT ================= */

interface AlertProps extends BaseProps{
	type?:
		| "info"
		| "success"
		| "warning"
		| "error"
}


export function Alert({
	children,
	type="info",
	className
}:AlertProps){

	const variants={

		info:
			"border border-primary/20 bg-primary/10 text-primary",

		success:
			"border border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400",

		warning:
			"border border-yellow-500/20 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",

		error:
			"border border-destructive/20 bg-destructive/10 text-destructive"

	}

	return(
		<div
			role="alert"
			className={cn(
				"rounded-xl p-4 text-sm",
				variants[type],
				className
			)}
		>
			{children}
		</div>
	)
}