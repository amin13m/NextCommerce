"use client"

import { useState } from "react"

import Link from "next/link"

import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  ClipboardList,
} from "lucide-react"

import {
  NOTIFICATION_PRIORITY_META,
  type NotificationPriority,
} from "@/app/feature/notifications/types"
import { formatJalaliDateTime } from "@/lib/format"

interface RecentNotification {
  id: number
  title: string
  body: string
  href: string | null
  priority: string
  createdAt: string | null
}

interface Props {
  onMenuClick: () => void
  unreadNotifications: number
  recentNotifications: RecentNotification[]
  openTasks: number
  user: {
    name: string
    role: string
  }
}

const iconButton =
  "relative rounded-xl p-2.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card"

export function AdminHeader({
  onMenuClick,
  unreadNotifications,
  recentNotifications,
  openTasks,
  user,
}: Props) {
  const [showNotifications, setShowNotifications] = useState(false)

  return (
    <header className="sticky top-16 z-30 flex h-[76px] items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-md sm:px-6 lg:top-[72px] lg:px-8">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          aria-label="باز کردن منو"
          className="rounded-xl border border-border bg-card p-2.5 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card lg:hidden"
        >
          <Menu size={20} />
        </button>

        <form
          action="/admin/search"
          method="get"
          role="search"
          className="hidden h-10 w-[300px] items-center gap-3 rounded-xl border border-border bg-muted/60 px-3 transition focus-within:border-primary/40 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15 sm:flex"
        >
          <Search size={18} className="shrink-0 text-muted-foreground" />

          <input
            name="q"
            aria-label="جستجو در پنل مدیریت"
            placeholder="جستجو در پنل مدیریت..."
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />

          <kbd className="shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ⌘ K
          </kbd>
        </form>

        <span className="text-sm font-bold text-foreground sm:hidden">
          داشبورد مدیریت
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        <Link
          href="/admin/tasks"
          aria-label={`وظایف (${openTasks} باز)`}
          className={iconButton}
        >
          <ClipboardList size={20} />

          {openTasks > 0 && (
            <span className="absolute -left-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-card">
              {openTasks.toLocaleString("fa-IR")}
            </span>
          )}
        </Link>

        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="اعلان‌ها"
            aria-expanded={showNotifications}
            className={iconButton}
          >
            <Bell size={20} />

            {unreadNotifications > 0 && (
              <span className="absolute -left-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-card">
                {unreadNotifications.toLocaleString("fa-IR")}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute left-0 top-12 w-80 rounded-2xl border border-border bg-surface-elevated p-4 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.28)]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-foreground">اعلان‌ها</p>

                <Link
                  href="/admin/notifications"
                  onClick={() => setShowNotifications(false)}
                  className="text-[11px] font-semibold text-primary hover:text-primary-hover"
                >
                  مشاهده همه
                </Link>
              </div>

              <div className="mt-3 space-y-2 text-sm">
                {recentNotifications.length === 0 && (
                  <p className="rounded-xl border border-border bg-muted/60 p-3 text-muted-foreground">
                    اعلان جدیدی وجود ندارد.
                  </p>
                )}

                {recentNotifications.map((notification) => {
                  const priority =
                    NOTIFICATION_PRIORITY_META[
                      notification.priority as NotificationPriority
                    ] ?? NOTIFICATION_PRIORITY_META.normal

                  const content = (
                    <>
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${priority.dot}`}
                        />
                        <p className="font-semibold text-foreground">
                          {notification.title}
                        </p>
                      </div>

                      <p className="mt-1 line-clamp-2 text-xs leading-6 text-muted-foreground">
                        {notification.body}
                      </p>

                      {notification.createdAt && (
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {formatJalaliDateTime(
                            new Date(notification.createdAt)
                          )}
                        </p>
                      )}
                    </>
                  )

                  return notification.href ? (
                    <Link
                      key={notification.id}
                      href={notification.href}
                      onClick={() => setShowNotifications(false)}
                      className="block rounded-xl border border-border bg-muted/60 p-3 transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div
                      key={notification.id}
                      className="rounded-xl border border-border bg-muted/60 p-3"
                    >
                      {content}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mx-1 hidden h-8 w-px bg-border sm:block" />

        <Link
          href="/admin/customers"
          className="flex items-center gap-2 rounded-xl p-1 transition-colors duration-150 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft font-bold text-primary-strong ring-1 ring-inset ring-primary/10">
            {user.name.charAt(0)}
          </div>

          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-foreground">
              {user.name}
            </p>

            <p className="mt-1 text-[11px] text-muted-foreground">
              خوش آمدید
            </p>
          </div>

          <ChevronDown
            size={16}
            className="hidden text-muted-foreground sm:block"
          />
        </Link>
      </div>
    </header>
  )
}
