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
			"border border-primary/15 bg-primary-soft text-primary-strong",

		success:
			"border border-success/20 bg-success-soft text-success-strong",

		warning:
			"border border-warning/20 bg-warning-soft text-warning-strong",

		error:
			"border border-danger/20 bg-danger-soft text-danger-strong"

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