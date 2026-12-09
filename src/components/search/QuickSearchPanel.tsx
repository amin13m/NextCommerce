"use client"

import Image from "next/image"
import Link from "next/link"
import {
  ArrowLeft,
  MessageSquare,
  Package,
  Percent,
  Search,
  SearchX,
  ShoppingBag,
  Star,
  Store,
  Tag,
  TriangleAlert,
  Users,
} from "lucide-react"
import { useState, type ComponentType } from "react"

import type {
  QuickSearchItem,
  QuickSearchKind,
  QuickSearchStatus,
} from "@/app/feature/search/quick-types"
import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type IconComponent = ComponentType<{ size?: number; className?: string }>

const KIND_ICONS: Record<QuickSearchKind, IconComponent> = {
  product: Package,
  order: ShoppingBag,
  customer: Users,
  coupon: Percent,
  message: MessageSquare,
  review: Star,
  brand: Store,
  tag: Tag,
}

function ResultThumbnail({
  src,
  Icon,
}: {
  src: string
  Icon: IconComponent
}) {
  const [failed, setFailed] = useState(false)

  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 text-muted-foreground">
      {failed ? (
        <Icon size={16} />
      ) : (
        <Image
          src={src}
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}

interface QuickSearchPanelProps {
  id: string
  open: boolean
  query: string
  status: QuickSearchStatus
  items: QuickSearchItem[]
  activeIndex: number
  allHref: string
  allLabel: string
  className?: string
  onHover: (index: number) => void
  onSelect: () => void
}

export default function QuickSearchPanel({
  id,
  open,
  query,
  status,
  items,
  activeIndex,
  allHref,
  allLabel,
  className,
  onHover,
  onSelect,
}: QuickSearchPanelProps) {
  const term = query.trim()

  if (!open || term.length < 2) return null

  return (
    <div
      id={id}
      data-quick-search-panel="true"
      role="listbox"
      aria-label="نتیجه‌های جستجوی سریع"
      className={cn(
        "quick-search-panel overflow-hidden rounded-2xl border border-border bg-card text-right shadow-[0_24px_50px_-24px_rgba(15,23,42,0.35)]",
        className
      )}
    >
      <div className="max-h-[min(20rem,50vh)] overflow-y-auto overscroll-contain p-1.5">
        {status === "loading" && (
          <div aria-hidden="true">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex items-center gap-3 rounded-xl px-2.5 py-2"
              >
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-muted" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-2.5 w-1/3 animate-pulse rounded bg-muted/70" />
                </div>
              </div>
            ))}
          </div>
        )}

        {status === "error" && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-xl bg-danger/10 px-3 py-3 text-xs font-medium text-danger"
          >
            <TriangleAlert size={15} className="shrink-0" />
            جستجو انجام نشد. دوباره تلاش کنید.
          </p>
        )}

        {status === "success" && items.length === 0 && (
          <p className="flex items-center gap-2 px-3 py-6 text-xs text-muted-foreground">
            <SearchX size={15} className="shrink-0" />
            نتیجه‌ای برای «{term}» پیدا نشد.
          </p>
        )}

        {status === "success" &&
          items.map((item, index) => {
            const Icon = KIND_ICONS[item.kind] ?? Search
            const isActive = index === activeIndex

            return (
              <Link
                key={item.id}
                id={`${id}-option-${index}`}
                href={item.href}
                role="option"
                aria-selected={isActive}
                onClick={onSelect}
                onMouseEnter={() => onHover(index)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-100",
                  isActive ? "bg-muted" : "hover:bg-muted/70"
                )}
              >
                {item.imageUrl ? (
                  <ResultThumbnail src={item.imageUrl} Icon={Icon} />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                    <Icon size={16} />
                  </span>
                )}

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-foreground">
                    {item.title}
                  </span>

                  {item.subtitle && (
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {item.subtitle}
                    </span>
                  )}
                </span>

                {typeof item.price === "number" && (
                  <span className="shrink-0 text-[11px] font-semibold text-foreground">
                    {formatPrice(item.price)} تومان
                  </span>
                )}
              </Link>
            )
          })}
      </div>

      <Link
        href={allHref}
        onClick={onSelect}
        className="flex items-center justify-between gap-2 border-t border-border bg-muted/40 px-3 py-2 text-[11px] font-semibold text-primary transition-colors hover:bg-muted"
      >
        <span className="truncate">{allLabel}</span>
        <ArrowLeft size={13} className="shrink-0" />
      </Link>
    </div>
  )
}