"use client"

import Link from "next/link"
import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import {
	Menu,
	X,
	ChevronLeft,
	ShoppingCart,
	Heart,
	Package,
	User,
	LayoutGrid,
	Tag,
	LayoutDashboard,
	type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui"
import { UserLogout } from "@/app/feature/auth/actions/logout"
import UserAvatar from "@/app/feature/auth/components/UserAvatar"
import { canAccessAdminPanel } from "@/app/feature/auth/access"

interface MobileMenuProps {
	user: {
		id: number
		name: string
		email: string
		role: "user" | "admin" | "super_admin"
		avatarUrl?: string | null
		isSuperAdmin: boolean
		isStaff: boolean
		staffActive: boolean
		permissions: string[]
	} | null
	cartCount?: number
}

export default function MobileMenu({
	user,
	cartCount = 0
}: MobileMenuProps) {

	const [open, setOpen] = useState(false)
	const panelRef = useRef<HTMLDivElement>(null)
	const lastFocusedRef = useRef<HTMLElement | null>(null)
	const mounted = useSyncExternalStore(
		() => () => {},
		() => true,
		() => false
	)

	useEffect(() => {
		if (!open) return

		// Removing a classic scrollbar would widen the viewport and shift fixed
		// elements (e.g. the mobile product bar). Only lock when there is no
		// scrollbar width to reclaim, which is the normal case on touch devices.
		const scrollbarWidth =
			window.innerWidth - document.documentElement.clientWidth

		if (scrollbarWidth > 0) return

		const previousOverflow = document.body.style.overflow
		document.body.style.overflow = "hidden"

		return () => {
			document.body.style.overflow = previousOverflow
		}
	}, [open])

	useEffect(() => {
		if (!open) {
			lastFocusedRef.current?.focus()
			return
		}

		lastFocusedRef.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null

		const panel = panelRef.current
		panel
			?.querySelector<HTMLButtonElement>('button[aria-label="بستن منو"]')
			?.focus()

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setOpen(false)
				return
			}

			if (event.key !== "Tab" || !panel) return

			const items = Array.from(
				panel.querySelectorAll<HTMLElement>(
					'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])'
				)
			).filter((element) => element.offsetParent !== null)

			if (items.length === 0) return

			const first = items[0]
			const last = items[items.length - 1]

			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault()
				last.focus()
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault()
				first.focus()
			}
		}

		document.addEventListener("keydown", handleKeyDown)

		return () => {
			document.removeEventListener("keydown", handleKeyDown)
		}
	}, [open])

	return (
		<>

			<Button
				variant="ghost"
				size="icon"
				className="lg:hidden"
				aria-label="منو"
				aria-expanded={open}
				aria-haspopup="dialog"
				onClick={() => setOpen((value) => !value)}
			>
				<Menu className="h-5 w-5" />
			</Button>

			{mounted && createPortal(
				<div
					className={`fixed inset-0 z-[80] overflow-hidden lg:hidden ${
						open ? "pointer-events-auto" : "pointer-events-none"
					}`}
					inert={!open}
				>

					<div
						className={`absolute inset-0 touch-none bg-overlay transition-opacity duration-300 ${
							open ? "opacity-100 backdrop-blur-[2px]" : "opacity-0"
						}`}
						onClick={() => setOpen(false)}
					/>

					<div
						ref={panelRef}
						role="dialog"
						aria-modal="true"
						aria-label="منو"
						className={`absolute right-0 top-0 flex h-full w-[69vw] max-w-sm flex-col border-l border-border bg-background shadow-2xl transition-transform duration-300 ${
							open ? "translate-x-0" : "translate-x-full"
						}`}
					>

						<div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">

							<Link href="/" className="text-lg font-bold" onClick={() => setOpen(false)}>
								Store
							</Link>

							<Button variant="ghost" size="icon" aria-label="بستن منو" onClick={() => setOpen(false)}>
								<X className="h-5 w-5" />
							</Button>

						</div>


						<div className="flex min-h-0 flex-1 flex-col">

							<div className="flex-1 overflow-y-auto overscroll-contain p-4">

								{user ? (

									<div className="mb-6 rounded-2xl border border-border bg-card p-4">

										<div className="flex items-center gap-3">

<UserAvatar name={user.name} avatarUrl={user.avatarUrl} />

											<div className="min-w-0 flex-1">

												<p className="truncate font-medium">
													{user.name}
												</p>

												<p className="truncate text-sm text-muted-foreground">
													{user.email}
												</p>

											</div>

										</div>

									</div>

								) : (

									<div className="mb-6 grid grid-cols-2 gap-3">

										<Button variant="outline" asChild>
											<Link href="/login" onClick={() => setOpen(false)}>
												ورود
											</Link>
										</Button>

										<Button asChild>
											<Link href="/register" onClick={() => setOpen(false)}>
												ثبت نام
											</Link>
										</Button>

									</div>

								)}

								<div className="space-y-1">

									<h3 className="mb-3 px-2 text-sm font-semibold text-muted-foreground">
										فروشگاه
									</h3>

<MenuLink
	href="/products"
	icon={Package}
	label="همه محصولات"
	onClick={() => setOpen(false)}
/>

<MenuLink
	href="/categorys"
	icon={LayoutGrid}
	label="دسته‌بندی‌ها"
	onClick={() => setOpen(false)}
/>

<MenuLink
	href="/brands"
	icon={Tag}
	label="برندها"
	onClick={() => setOpen(false)}
/>

<MenuLink
	href="/wishlist"
	icon={Heart}
	label="علاقه‌مندی‌ها"
	onClick={() => setOpen(false)}
/>

<MenuLink
	href="/cart"
	icon={ShoppingCart}
	label="سبد خرید"
	badge={cartCount}
	onClick={() => setOpen(false)}
/>

								</div>

								<div className="my-6 h-px bg-border" />

								<div className="space-y-1">

									<h3 className="mb-3 px-2 text-sm font-semibold text-muted-foreground">
										برندهای محبوب
									</h3>

									<div className="grid grid-cols-2 gap-2">

										{["Apple", "Samsung", "Xiaomi", "Sony", "Asus", "Lenovo"].map((brand) => (
											<Link
												key={brand}
												href={`/products?brand=${brand.toLowerCase()}`}
												onClick={() => setOpen(false)}
												className="rounded-xl border border-border p-3 text-sm transition hover:bg-muted"
											>
												{brand}
											</Link>
										))}

									</div>

								</div>

								{user && (

									<>

										<div className="my-6 h-px bg-border" />

										<div className="space-y-1">

											<h3 className="mb-3 px-2 text-sm font-semibold text-muted-foreground">
												حساب کاربری
											</h3>

											<MenuLink href="/dashboard" icon={LayoutDashboard} label="داشبورد" onClick={() => setOpen(false)} />

											<MenuLink href="/profile" icon={User} label="پروفایل" onClick={() => setOpen(false)} />

											<MenuLink href="/orders" icon={Package} label="سفارش‌های من" onClick={() => setOpen(false)} />

											{canAccessAdminPanel(user) && (
												<MenuLink href="/admin" icon={LayoutGrid} label="پنل مدیریت" onClick={() => setOpen(false)} />
											)}

										</div>

									</>

								)}

							</div>

							{user && (

								<div className="shrink-0 border-t border-border p-4">

									<form action={UserLogout}>

										<Button type="submit" variant="outline" className="w-full">
											خروج از حساب
										</Button>

									</form>

								</div>

							)}

						</div>

					</div>

				</div>,
				document.body
			)}

		</>
	)
}

function MenuLink({
	href,
	icon: Icon,
	label,
	badge,
	onClick
}: {
	href: string
	icon: LucideIcon
	label: string
	badge?: number
	onClick: () => void
}) {

	return (
		<Link
			href={href}
			onClick={onClick}
			className="flex items-center justify-between rounded-xl px-3 py-3 transition hover:bg-muted"
		>

			<div className="flex items-center gap-3">

				<Icon className="h-5 w-5 text-muted-foreground" />

				<span className="font-medium">
					{label}
				</span>

				{typeof badge === "number" && badge > 0 && (
					<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-medium text-primary-foreground">
						{badge.toLocaleString("fa-IR")}
					</span>
				)}

			</div>

			<ChevronLeft className="h-4 w-4 text-muted-foreground" />

		</Link>
	)
}     