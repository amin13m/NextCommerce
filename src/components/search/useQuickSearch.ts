"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

import type {
  QuickSearchItem,
  QuickSearchStatus,
} from "@/app/feature/search/quick-types"

const MIN_CHARS = 2
const DEBOUNCE_MS = 250

type Searcher = (query: string) => Promise<QuickSearchItem[]>

/**
 * Minimal navbar quick-search state: debounced lookup, stale-response guard,
 * outside-click / Escape closing and roving keyboard selection. It owns nothing
 * but the dropdown; the surrounding navbar input stays exactly as it was.
 *
 * The containers are created by the caller so the hook never hands a ref back
 * through its result object.
 */
export function useQuickSearch(
  search: Searcher,
  allHrefBase: string,
  containerRef: React.RefObject<HTMLElement | null>,
  panelRef?: React.RefObject<HTMLElement | null>
) {
  const router = useRouter()

  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<QuickSearchItem[]>([])
  const [status, setStatus] = useState<QuickSearchStatus>("idle")
  const [activeIndex, setActiveIndex] = useState(-1)

  const requestRef = useRef(0)
  const completedTermRef = useRef("")

  const term = query.trim()
  const ready = term.length >= MIN_CHARS
  const allHref = ready
    ? `${allHrefBase}${encodeURIComponent(term)}`
    : allHrefBase

  useEffect(() => {
    if (!ready) {
      // Invalidate any answer that is still in flight for the old text.
      requestRef.current += 1
      completedTermRef.current = ""
      return
    }

    // Same query, already answered: never spend a request again.
    if (completedTermRef.current === term) return

    setStatus("loading")

    const requestId = ++requestRef.current

    const timer = window.setTimeout(async () => {
      try {
        const results = await search(term)

        if (requestId !== requestRef.current) return

        completedTermRef.current = term
        setItems(results)
        setStatus("success")
        setActiveIndex(-1)
      } catch {
        if (requestId !== requestRef.current) return

        completedTermRef.current = ""
        setItems([])
        setStatus("error")
        setActiveIndex(-1)
      }
    }, DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
  }, [ready, term, search])

  useEffect(() => {
    if (!open) return

    const isInside = (target: EventTarget | null) => {
      if (!target || !(target instanceof Node)) return false
      if (containerRef.current?.contains(target)) return true
      if (panelRef?.current?.contains(target)) return true
      // Portaled mobile dropdowns are not descendants of the input container.
      if (target instanceof Element && target.closest("[data-quick-search-panel]")) {
        return true
      }
      return false
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!isInside(event.target)) {
        setOpen(false)
      }
    }

    const handleTouchStart = (event: TouchEvent) => {
      if (!isInside(event.target)) {
        setOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return

      setOpen(false)
      setActiveIndex(-1)
    }

    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("touchstart", handleTouchStart, { passive: true })
    document.addEventListener("keydown", handleEscape)

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("touchstart", handleTouchStart)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [containerRef, open])

  const go = useCallback(
    (href: string) => {
      setOpen(false)
      setActiveIndex(-1)
      setQuery("")
      router.push(href)
    },
    [router]
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        setOpen(false)
        setActiveIndex(-1)
        return
      }

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        setOpen(true)

        if (status !== "success" || items.length === 0) return

        setActiveIndex((current) => {
          if (event.key === "ArrowDown") {
            return (current + 1) % items.length
          }

          return current <= 0 ? items.length - 1 : current - 1
        })
        return
      }

      if (event.key !== "Enter" || !ready) return

      event.preventDefault()

      if (open && status === "success" && items.length > 0) {
        go((items[activeIndex] ?? items[0]).href)
        return
      }

      go(allHref)
    },
    [activeIndex, allHref, go, items, open, ready, status]
  )

  return {
    query,
    setQuery,
    open,
    openPanel: () => setOpen(true),
    closePanel: () => setOpen(false),
    status: ready ? status : "idle",
    items: ready ? items : [],
    activeIndex: ready ? activeIndex : -1,
    setActiveIndex,
    handleKeyDown,
    selectItem: go,
    allHref,
  }
}