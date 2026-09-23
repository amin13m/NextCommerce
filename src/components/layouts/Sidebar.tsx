"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
	LayoutDashboard,
	Package,
	ShoppingCart,
	Users,
	Boxes,
	Image,
	Settings
} from "lucide-react"

import { cn } from "@/lib/utils"



const menuItems = [

	{
		title:"داشبورد",
		href:"/admin",
		icon:LayoutDashboard
	},

	{
		title:"محصولات",
		href:"/admin/products",
		icon:Package
	},

	{
		title:"سفارش‌ها",
		href:"/admin/orders",
		icon:ShoppingCart
	},

	{
		title:"کاربران",
		href:"/admin/users",
		icon:Users
	},

	{
		title:"موجودی",
		href:"/admin/inventory",
		icon:Boxes
	},

	{
		title:"مدیا",
		href:"/admin/media",
		icon:Image
	},

	{
		title:"تنظیمات",
		href:"/admin/settings",
		icon:Settings
	}

]



export default function Sidebar(){


	const pathname = usePathname()



	return(

		<aside className="hidden h-screen w-64 border-e border-border bg-card lg:flex lg:flex-col">


			<div className="flex h-16 items-center border-b border-border px-6">

				<Link
					href="/admin"
					className="text-xl font-bold"
				>
					Admin
				</Link>

			</div>





			<nav className="flex-1 space-y-1 p-4">


				{menuItems.map((item)=>{


					const Icon=item.icon

					const active =
						pathname===item.href



					return(

						<Link

							key={item.href}

							href={item.href}

							className={cn(
								"flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition",
								active
									? "bg-primary text-primary-foreground"
									: "text-muted-foreground hover:bg-muted hover:text-foreground"
							)}

						>

							<Icon className="h-5 w-5"/>


							<span>
								{item.title}
							</span>


						</Link>

					)

				})}


			</nav>



		</aside>

	)

}