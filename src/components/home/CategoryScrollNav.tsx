"use client"

import Link from "next/link"
import { useEffect, useRef } from "react"

import type { CategoryCardData } from "@/app/feature/category/types"

interface CategoryScrollNavProps {
  categories: CategoryCardData[]
}

export default function CategoryScrollNav({
  categories,
}: CategoryScrollNavProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = scrollRef.current

    if (!element) return

    const handleWheel = (event: WheelEvent) => {
      if (element.scrollWidth <= element.clientWidth) return

      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return

      event.preventDefault()

      element.scrollBy({
        left: event.deltaY,
        behavior: "auto",
      })
    }

    element.addEventListener("wheel", handleWheel, {
      passive: false,
    })

    return () => {
      element.removeEventListener("wheel", handleWheel)
    }
  }, [])

  if (categories.length === 0) {
    return null
  }

  return (
    <div className="lg:hidden sticky top-16 z-30 block w-full max-w-full min-w-0 overflow-hidden bg-background/95 py-2 backdrop-blur">
      <div
        ref={scrollRef}
        dir="rtl"
        className="flex w-full max-w-full min-w-0 flex-nowrap gap-2 overflow-x-auto overflow-y-hidden px-4"
        style={{
          scrollbarWidth: "none",
          overscrollBehaviorX: "contain",
        }}
      >
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/products?category=${encodeURIComponent(category.slug)}`}
            className="flex h-10 shrink-0 grow-0 basis-auto items-center gap-2 whitespace-nowrap rounded-full border border-border bg-background px-3 text-xs font-medium"
          >
            {category.image && (
              <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-muted">
                <img
                  src={category.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </span>
            )}

            <span className="shrink-0">
              {category.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}