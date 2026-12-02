import Link from "next/link"
import type { ReactNode } from "react"

import { ChevronLeft, ChevronRight } from "lucide-react"

/* ==========================================================================
   PAGE HEADER
   ========================================================================== */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>

        {description && (
          <p className="mt-2 text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  )
}

/* ==========================================================================
   EMPTY STATE
   ========================================================================== */

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-card px-6 py-14 text-center">
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          {icon}
        </div>
      )}

      <p className="font-bold text-foreground">{title}</p>

      {description && (
        <p className="mt-2 max-w-md text-sm leading-7 text-muted-foreground">
          {description}
        </p>
      )}

      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ==========================================================================
   PAGINATION
   ========================================================================== */

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index)
}

export function Pagination({
  page,
  pageCount,
  basePath,
  query = {},
}: {
  page: number
  pageCount: number
  basePath: string
  query?: Record<string, string | undefined>
}) {
  if (pageCount <= 1) {
    return null
  }

  function href(target: number) {
    const params = new URLSearchParams()

    for (const [key, value] of Object.entries(query)) {
      if (value && key !== "page") {
        params.set(key, value)
      }
    }

    if (target > 1) {
      params.set("page", String(target))
    }

    const search = params.toString()

    return search ? `${basePath}?${search}` : basePath
  }

  const pages: Array<number | "gap"> = []

  if (pageCount <= 7) {
    pages.push(...range(1, pageCount))
  } else if (page <= 4) {
    pages.push(...range(1, 5), "gap", pageCount)
  } else if (page >= pageCount - 3) {
    pages.push(1, "gap", ...range(pageCount - 4, pageCount))
  } else {
    pages.push(1, "gap", ...range(page - 1, page + 1), "gap", pageCount)
  }

  const linkClass =
    "flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"

  return (
    <nav
      aria-label="صفحه‌بندی"
      className="flex flex-wrap items-center justify-center gap-2"
    >
      {page > 1 ? (
        <Link
          href={href(page - 1)}
          className={`${linkClass} border-border bg-card text-foreground hover:border-border-strong hover:bg-muted`}
        >
          <ChevronRight size={16} />
          قبلی
        </Link>
      ) : (
        <span className={`${linkClass} cursor-not-allowed border-border bg-muted text-muted-foreground`}>
          <ChevronRight size={16} />
          قبلی
        </span>
      )}

      {pages.map((item, index) =>
        item === "gap" ? (
          <span
            key={`gap-${index}`}
            className="px-1 text-xs text-muted-foreground"
          >
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-current={item === page ? "page" : undefined}
            className={`${linkClass} ${
              item === page
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-border-strong hover:bg-muted"
            }`}
          >
            {item.toLocaleString("fa-IR")}
          </Link>
        )
      )}

      {page < pageCount ? (
        <Link
          href={href(page + 1)}
          className={`${linkClass} border-border bg-card text-foreground hover:border-border-strong hover:bg-muted`}
        >
          بعدی
          <ChevronLeft size={16} />
        </Link>
      ) : (
        <span className={`${linkClass} cursor-not-allowed border-border bg-muted text-muted-foreground`}>
          بعدی
          <ChevronLeft size={16} />
        </span>
      )}
    </nav>
  )
}
