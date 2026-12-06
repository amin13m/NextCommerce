"use client"

import Link from "next/link"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"

import { Button } from "@/components/ui"
import { UserLogout } from "@/app/feature/auth/actions/logout"
import UserAvatar from "@/app/feature/auth/components/UserAvatar"
import { canAccessAdminPanel } from "@/app/feature/auth/access"

interface UserDropdownProps {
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
  }
}

export default function UserDropdown({ user }: UserDropdownProps) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="ghost"
          className="h-auto gap-3 rounded-xl pr-1 hover:bg-muted pl-0"
        >
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.role}</p>
          </div>

          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
        </Button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-56 rounded-2xl border border-border bg-card p-2 shadow-lg"
        >
          <DropdownMenu.Item asChild>
            <Link
              href="/dashboard"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              داشبورد
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/profile"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              پروفایل
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/orders"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              سفارش‌ها
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/notifications"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              اعلان‌ها
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/questions"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              پرسش‌های من
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link
              href="/wishlist"
              className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
            >
              علاقه‌مندی‌ها
            </Link>
          </DropdownMenu.Item>

          {canAccessAdminPanel(user) && (
            <DropdownMenu.Item asChild>
              <Link
                href="/admin"
                className="block rounded-xl px-3 py-2 text-center text-sm outline-none hover:bg-muted focus:bg-muted"
              >
                پنل مدیریت
              </Link>
            </DropdownMenu.Item>
          )}

          <DropdownMenu.Separator className="my-2 h-px bg-border" />

          <form action={UserLogout} className="w-full">
            <button
              type="submit"
              className="
                w-full
                rounded-xl
                px-3
                py-2
                text-center
                text-sm
                text-destructive
                outline-none
                transition-colors
                hover:bg-muted
                focus:bg-muted
              "
            >
              خروج
            </button>
          </form>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}