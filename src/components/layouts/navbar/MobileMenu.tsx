"use client"

import Link from "next/link"
import { useEffect, useState, useSyncExternalStore } from "react"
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

interface MobileMenuProps {
	user: {
		id: number
		name: string
		email: string
		role: "user" | "admin" | "super_admin"
		avatarUrl?: string | null
	} | null
	cartCount?: number
}

export default function MobileMenu({
	user,
	cartCount = 0
}: MobileMenuProps) {

	const [open, setOpen] = useState(false)
	const mounted = useSyncExternalStore(
		() => () => {},
		() => true,
		() => false
	)

	useEffect(() => {
		document.body.style.overflow = open ? "hidden" : ""
		return () => {
			document.body.style.overflow = ""
		}
	}, [open])

	return (
		<>

			<Button variant="ghost" size="icon" className="lg:hidden" aria-label="منو" onClick={() => setOpen(true)}>
				<Menu className="h-5 w-5" />
			</Button>

			{mounted && open && createPortal(
				<div className="fixed inset-0 z-50 lg:hidden">

					<div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />

					<div className="absolute right-0 top-0 h-full w-[69vw] max-w-sm border-l border-border bg-background shadow-2xl">

						<div className="flex h-16 items-center justify-between border-b border-border px-4">

							<Link href="/" className="text-lg font-bold" onClick={() => setOpen(false)}>
								Store
							</Link>

							<Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
								<X className="h-5 w-5" />
							</Button>

						</div>


						<div className="flex h-[calc(100%-8rem)] flex-col">

							<div className="flex-1 overflow-y-auto p-4">

								{user ? (

									<div className="mb-6 rounded-2xl border border-border bg-card p-4">

										<div className="flex items-center gap-3">

<UserAvatar name={user.name} avatarUrl={user.avatarUrl} />

											<div>

												<p className="font-medium">
													{user.name}
												</p>

												<p className="text-sm text-muted-foreground">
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

											{(user.role === "admin" || user.role === "super_admin") && (
												<MenuLink href="/admin" icon={LayoutGrid} label="پنل مدیریت" onClick={() => setOpen(false)} />
											)}

										</div>

									</>

								)}

							</div>

							{user && (

								<div className="border-t border-border p-4">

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