"use client"

import { useRef, useState, useTransition } from "react"

import Link from "next/link"
import { useRouter } from "next/navigation"

import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  ClipboardList,
  Check,
  CheckCheck,
  RefreshCw,
  X,
} from "lucide-react"

import { useAccess } from "@/app/feature/auth/components/PermissionProvider"
import { quickSearchAdmin } from "@/app/feature/search/actions/quick-search"
import QuickSearchPanel from "@/components/search/QuickSearchPanel"
import { useQuickSearch } from "@/components/search/useQuickSearch"
import {
  markAllNotificationsReadAction,
  markNotificationReadByIdAction,
} from "@/app/feature/notifications/actions/update"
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
  const router = useRouter()
  const access = useAccess()
  const [showNotifications, setShowNotifications] = useState(false)
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const mobileSearchRef = useRef<HTMLDivElement>(null)
  const search = useQuickSearch(
    quickSearchAdmin,
    "/admin/search?q=",
    searchRef
  )
  const mobileSearch = useQuickSearch(
    quickSearchAdmin,
    "/admin/search?q=",
    mobileSearchRef
  )
  const [isPending, startTransition] = useTransition()
  const [readIds, setReadIds] = useState<number[]>([])
  const [markAllStartedFor, setMarkAllStartedFor] = useState<
    RecentNotification[] | null
  >(null)
  const [error, setError] = useState<string | null>(null)

  const inFlightReads = useRef<Set<number>>(new Set())
  const markAllInFlight = useRef(false)

  /*
   * Optimistic state is derived from the current server props instead of a
   * mirrored state value. Once the refreshed list arrives, read items simply
   * disappear from the unread-only payload and the badge returns to the
   * server count without any effect-driven state sync.
   */
  const allReadStarted = markAllStartedFor === recentNotifications

  const effectiveReadIds = allReadStarted
    ? recentNotifications.map((item) => item.id)
    : readIds.filter((id) =>
        recentNotifications.some((item) => item.id === id)
      )

  const displayedUnread = allReadStarted
    ? 0
    : Math.max(0, unreadNotifications - effectiveReadIds.length)

  function isLocallyRead(id: number): boolean {
    return effectiveReadIds.includes(id)
  }

  function toggleNotifications() {
    setError(null)
    setShowNotifications((current) => !current)
  }

  function refreshNotifications() {
    setError(null)
    startTransition(() => {
      router.refresh()
    })
  }

  function markRead(id: number) {
    if (inFlightReads.current.has(id)) return
    if (isLocallyRead(id)) return

    inFlightReads.current.add(id)
    setError(null)

    // Optimistic read indicator + badge, reverted below if the action fails.
    setReadIds((current) =>
      current.includes(id) ? current : [...current, id]
    )

    startTransition(async () => {
      try {
        const result = await markNotificationReadByIdAction(id)

        if (!result.success) {
          setReadIds((current) => current.filter((item) => item !== id))
          setError(result.message ?? "خطا در ثبت اعلان. دوباره تلاش کنید.")
          return
        }

        router.refresh()
      } catch {
        setReadIds((current) => current.filter((item) => item !== id))
        setError("خطا در ثبت اعلان. دوباره تلاش کنید.")
      } finally {
        inFlightReads.current.delete(id)
      }
    })
  }

  function markAllRead() {
    if (markAllInFlight.current || displayedUnread === 0) return

    markAllInFlight.current = true
    setError(null)

    const previousSnapshot = markAllStartedFor
    setMarkAllStartedFor(recentNotifications)

    startTransition(async () => {
      try {
        const result = await markAllNotificationsReadAction()

        if (!result.success) {
          setMarkAllStartedFor(previousSnapshot)
          setError(
            result.message ?? "خطا در خواندن اعلان‌ها. دوباره تلاش کنید."
          )
          return
        }

        router.refresh()
      } catch {
        setMarkAllStartedFor(previousSnapshot)
        setError("خطا در خواندن اعلان‌ها. دوباره تلاش کنید.")
      } finally {
        markAllInFlight.current = false
      }
    })
  }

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

        <div ref={searchRef} className="relative hidden sm:block">
          <form
            action="/admin/search"
            method="get"
            role="search"
            className="flex h-10 w-[300px] items-center gap-3 rounded-xl border border-border bg-muted/60 px-3 transition focus-within:border-primary/40 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/15"
          >
            <Search size={18} className="shrink-0 text-muted-foreground" />

            <input
              name="q"
              aria-label="جستجو در پنل مدیریت"
              placeholder="جستجو در پنل مدیریت..."
              value={search.query}
              onChange={(event) => search.setQuery(event.target.value)}
              onFocus={search.openPanel}
              onKeyDown={search.handleKeyDown}
              role="combobox"
              aria-expanded={search.open}
              aria-controls="admin-quick-search"
              autoComplete="off"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />

            {search.query.length > 0 ? (
              <button
                type="button"
                aria-label="پاک کردن جستجو"
                onClick={() => search.setQuery("")}
                className="shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X size={14} />
              </button>
            ) : (
              <kbd className="shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ⌘ K
              </kbd>
            )}
          </form>

          <QuickSearchPanel
            id="admin-quick-search"
            open={search.open}
            query={search.query}
            status={search.status}
            items={search.items}
            activeIndex={search.activeIndex}
            allHref={search.allHref}
            allLabel="مشاهده همه نتایج در پنل"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[26rem] max-w-[calc(100vw-2rem)]"
            onHover={search.setActiveIndex}
            onSelect={() => search.closePanel()}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setShowMobileSearch((current) => !current)
            mobileSearch.setQuery("")
            mobileSearch.closePanel()
          }}
          aria-label="جستجو در پنل مدیریت"
          aria-expanded={showMobileSearch}
          className={`${iconButton} sm:hidden`}
        >
          <Search size={20} />
        </button>

        <span className="truncate text-sm font-bold text-foreground sm:hidden">
          داشبورد مدیریت
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        {access.hasPermission("tasks.view") && (
          <Link
            href="/admin/tasks?status=open"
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
        )}

        <div className="relative">
          {access.hasPermission("notifications.view") && (
            <button
              onClick={toggleNotifications}
              aria-label="اعلان‌ها"
              aria-expanded={showNotifications}
              className={iconButton}
            >
              <Bell size={20} />

              {displayedUnread > 0 && (
                <span className="absolute -left-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-card">
                  {displayedUnread.toLocaleString("fa-IR")}
                </span>
              )}
            </button>
          )}

          {showNotifications && (
            <div className="fixed left-1/2 top-[calc(100%+0.5rem)] z-[80] w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border border-border bg-surface-elevated p-4 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.28)] lg:absolute lg:left-0 lg:top-12 lg:z-auto lg:translate-x-0">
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

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={isPending || displayedUnread === 0}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary transition hover:bg-muted disabled:opacity-40"
                >
                  <CheckCheck size={13} />
                  خواندن همه
                </button>

                <button
                  type="button"
                  onClick={refreshNotifications}
                  disabled={isPending}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted disabled:opacity-40"
                >
                  <RefreshCw size={13} className={isPending ? "animate-spin" : ""} />
                  به‌روزرسانی
                </button>
              </div>

              {error && (
                <p role="alert" className="mt-2 text-[11px] text-danger">
                  {error}
                </p>
              )}

              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm lg:max-h-none lg:overflow-visible">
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

                  const isRead = isLocallyRead(notification.id)

                  const content = (
                    <>
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${priority.dot}`}
                        />
                        <p className="font-semibold text-foreground">
                          {notification.title}
                        </p>
                        {isRead && (
                          <Check
                            size={13}
                            className="ms-auto shrink-0 text-primary"
                          />
                        )}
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

                  const itemClassName = `block rounded-xl border p-3 transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 ${
                    isRead
                      ? "border-border bg-card opacity-70"
                      : "border-border bg-muted/60"
                  }`

                  return notification.href ? (
                    <Link
                      key={notification.id}
                      href={notification.href}
                      onClick={() => {
                        setShowNotifications(false)
                        markRead(notification.id)
                      }}
                      className={itemClassName}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => markRead(notification.id)}
                      disabled={isPending || isRead}
                      className={`w-full text-right ${itemClassName}`}
                    >
                      {content}
                    </button>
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

      {showMobileSearch && (
        <div className="absolute inset-x-0 top-full z-[60] border-b border-border bg-card p-3 shadow-lg sm:hidden">
          <div ref={mobileSearchRef}>
            <form action="/admin/search" method="get" role="search" className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />

              <input
                name="q"
                aria-label="جستجو در پنل مدیریت"
                placeholder="جستجو در پنل مدیریت..."
                value={mobileSearch.query}
                onChange={(event) => mobileSearch.setQuery(event.target.value)}
                onFocus={mobileSearch.openPanel}
                onKeyDown={mobileSearch.handleKeyDown}
                role="combobox"
                aria-expanded={mobileSearch.open}
                aria-controls="admin-mobile-quick-search"
                autoComplete="off"
                className="h-10 w-full rounded-xl border border-border bg-muted/60 pl-3 pr-9 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-primary/15"
              />
            </form>

            <QuickSearchPanel
              id="admin-mobile-quick-search"
              open={mobileSearch.open}
              query={mobileSearch.query}
              status={mobileSearch.status}
              items={mobileSearch.items}
              activeIndex={mobileSearch.activeIndex}
              allHref={mobileSearch.allHref}
              allLabel="مشاهده همه نتایج در پنل"
              className="mt-2"
              onHover={mobileSearch.setActiveIndex}
              onSelect={() => {
                setShowMobileSearch(false)
                mobileSearch.closePanel()
              }}
            />
          </div>
        </div>
      )}
    </header>
  )
}
