"use client"

import { Search, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { quickSearchStorefront } from "@/app/feature/product/actions/quick-search"
import QuickSearchPanel from "@/components/search/QuickSearchPanel"
import QuickSearchPortal from "@/components/search/QuickSearchPortal"
import { useQuickSearch } from "@/components/search/useQuickSearch"
import { Button, Input } from "@/components/ui"

interface MobileNavbarSearchProps {
  children: React.ReactNode
}

export default function MobileNavbarSearch({
  children,
}: MobileNavbarSearchProps) {
  const [open, setOpen] = useState(false)
  const [actionsWidth, setActionsWidth] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const search = useQuickSearch(
    quickSearchStorefront,
    "/products?search=",
    containerRef,
    panelRef
  )

  const inputRef = useRef<HTMLInputElement>(null)
  const actionsMeasureRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = actionsMeasureRef.current

    if (!element) return

    const updateWidth = () => {
      setActionsWidth(element.getBoundingClientRect().width)
    }

    updateWidth()

    const observer = new ResizeObserver(updateWidth)
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) return

    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 200)

    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeSearch()
      }
    }

    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  function closeSearch() {
    inputRef.current?.blur()
    search.setQuery("")
    setOpen(false)
  }

  return (
    <div className="flex min-w-0 flex-1 justify-end overflow-hidden">

      {/* Search area */}
      <div
        className={`
          flex min-w-0 items-center
          transition-[width,transform,opacity]
          duration-300 ease-out
          ${open
            ? "w-full translate-x-0"
            : "w-10 translate-x-0"
          }
        `}
      >

        {/* Search button */}
        <div
          className={`
            shrink-0
            transition-all duration-300 ease-out
            ${open
              ? "w-0 -translate-x-3 overflow-hidden opacity-0"
              : "w-10 translate-x-0 opacity-100"
            }
          `}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="جستجو"
            onClick={() => setOpen(true)}
          >
            <Search className="h-5 w-5" />
          </Button>
        </div>

        {/* Input */}
        <div
          className={`
            flex min-w-0 flex-1 items-center
            transition-all duration-300 ease-out
            ${open
              ? "translate-x-0 opacity-100"
              : "pointer-events-none translate-x-4 opacity-0"
            }
          `}
        >
          <div ref={containerRef} className="relative w-full min-w-0">

            <Input
              ref={inputRef}
              type="search"
              value={search.query}
              onChange={(event) => search.setQuery(event.target.value)}
              onFocus={search.openPanel}
              onKeyDown={search.handleKeyDown}
              role="combobox"
              aria-expanded={search.open}
              aria-controls="mobile-quick-search"
              placeholder="جستجوی محصولات..."
              autoComplete="off"
              className="
                h-10
                w-full
                rounded-xl
                pl-3
                pr-8
              "
            />

            <Search
              aria-hidden="true"
              className="
                pointer-events-none
                absolute
                right-3
                top-1/2
                z-20
                h-4
                w-4
                -translate-y-1/2
                text-muted-foreground
              "
            />

            <button
              type="button"
              aria-label="بستن جستجو"
              onClick={closeSearch}
              className="
                absolute
                left-1
                top-1/2
                z-20
                flex
                h-8
                w-8
                -translate-y-1/2
                items-center
                justify-center
                rounded-lg
                text-muted-foreground
                transition-colors
                hover:bg-muted
                hover:text-foreground
              "
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <QuickSearchPortal>
              <div ref={panelRef} className="fixed inset-x-3 top-[4.5rem] z-[100]">
                <QuickSearchPanel
                  id="mobile-quick-search"
                  open={search.open}
                  query={search.query}
                  status={search.status}
                  items={search.items}
                  activeIndex={search.activeIndex}
                  allHref={search.allHref}
                  allLabel="مشاهده همه نتایج"
                  className=""
                  onHover={search.setActiveIndex}
                  onSelect={() => search.closePanel()}
                />
              </div>
            </QuickSearchPortal>

          </div>
        </div>

      </div>

      {/* Cart / User */}
      <div
        className="shrink-0 overflow-hidden transition-[width] duration-300 ease-out"
        style={{
          width: open ? 0 : actionsWidth,
        }}
      >
        {/* Fixed measurement layer */}
        <div
          ref={actionsMeasureRef}
          className="flex w-max items-center gap-1 sm:gap-2"
        >
          {/* Animated content */}
          <div
            className={`
              flex items-center gap-2 sm:gap-4
              transition-[transform,opacity]
              duration-300 ease-out
              ${open
                ? "translate-x-8 opacity-0"
                : "opacity-100"
              }
            `}
          >
            {children}
          </div>
        </div>
      </div>

    </div>
  )
}