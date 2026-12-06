"use client"

import { useEffect, useState, useTransition } from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { Bell, CheckCheck, RefreshCw } from "lucide-react"

import {
  NOTIFICATION_PRIORITY_META,
  type NotificationPriority,
} from "@/app/feature/notifications/types"
import {
  markAllCustomerNotificationsReadAction,
  markCustomerNotificationReadAction,
} from "@/app/feature/notifications/actions/customer"
import { formatJalaliDateTime } from "@/lib/format"

export interface CustomerNotificationItem {
  id: number
  title: string
  body: string
  href: string | null
  priority: string
  createdAt: string | null
}

interface CustomerNotificationsProps {
  unreadCount: number
  notifications: CustomerNotificationItem[]
}

export default function CustomerNotifications({
  unreadCount,
  notifications,
}: CustomerNotificationsProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  // Keep the bell badge fresh without disrupting the dropdown interaction.
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 30_000)
    return () => window.clearInterval(timer)
  }, [router])

  function toggle() {
    const next = !open
    setOpen(next)

    // Refresh on open so the bell reflects server-side events promptly.
    if (next) router.refresh()
  }

  function markRead(id: number) {
    startTransition(async () => {
      await markCustomerNotificationReadAction(id)
      router.refresh()
    })
  }

  function markAll() {
    startTransition(async () => {
      await markAllCustomerNotificationsReadAction()
      router.refresh()
    })
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label="اعلان‌های من"
        aria-expanded={open}
        className="relative rounded-xl p-2.5 -left-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="absolute -left-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-background">
            {unreadCount.toLocaleString("fa-IR")}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-1/2 top-[4.5rem] z-[80] w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-border bg-surface-elevated p-4 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.28)] lg:absolute lg:left-0 lg:top-12 lg:translate-x-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-foreground">اعلان‌های من</p>

            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-primary hover:text-primary-hover"
            >
              مشاهده همه
            </Link>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={markAll}
              disabled={isPending || unreadCount === 0}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary transition hover:bg-muted disabled:opacity-40"
            >
              <CheckCheck size={13} />
              خواندن همه
            </button>

            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted"
            >
              <RefreshCw size={13} className={isPending ? "animate-spin" : ""} />
              به‌روزرسانی
            </button>
          </div>

          <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
            {notifications.length === 0 && (
              <p className="rounded-xl border border-border bg-muted/60 p-3 text-muted-foreground">
                اعلان جدیدی وجود ندارد.
              </p>
            )}

            {notifications.map((notification) => {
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
                      {formatJalaliDateTime(new Date(notification.createdAt))}
                    </p>
                  )}
                </>
              )

              return notification.href ? (
                <Link
                  key={notification.id}
                  href={notification.href}
                  onClick={() => {
                    setOpen(false)
                    markRead(notification.id)
                  }}
                  className="block rounded-xl border border-border bg-muted/60 p-3 transition-colors hover:border-border-strong"
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => markRead(notification.id)}
                  className="block w-full rounded-xl border border-border bg-muted/60 p-3 text-right transition-colors hover:border-border-strong"
                >
                  {content}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
