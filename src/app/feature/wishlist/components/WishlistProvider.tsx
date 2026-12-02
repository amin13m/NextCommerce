"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { usePathname, useRouter } from "next/navigation"

import { toggleWishlistAction } from "../actions/toggle-wishlist"

interface WishlistContextValue {
  wishlistedIds: number[]
  isWishlisted: (productId: number) => boolean
  isPending: (productId: number) => boolean
  toggle: (productId: number) => Promise<void>
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

interface WishlistProviderProps {
  initialIds: number[]
  children: ReactNode
}

export function WishlistProvider({
  initialIds,
  children,
}: WishlistProviderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [ids, setIds] = useState<number[]>(initialIds)
  const [pendingIds, setPendingIds] = useState<number[]>([])

  const isWishlisted = useCallback(
    (productId: number) => ids.includes(productId),
    [ids]
  )

  const isPending = useCallback(
    (productId: number) => pendingIds.includes(productId),
    [pendingIds]
  )

  const toggle = useCallback(
    async (productId: number) => {
      if (pendingIds.includes(productId)) return

      const wasWishlisted = ids.includes(productId)

      setIds((current) =>
        wasWishlisted
          ? current.filter((id) => id !== productId)
          : [...current, productId]
      )
      setPendingIds((current) => [...current, productId])

      try {
        const result = await toggleWishlistAction(productId)

        if (result.requiresAuth) {
          setIds((current) =>
            wasWishlisted
              ? [...current, productId]
              : current.filter((id) => id !== productId)
          )
          router.push(`/login?next=${encodeURIComponent(pathname || "/")}`)
          return
        }

        if (!result.success) {
          setIds((current) =>
            wasWishlisted
              ? [...current, productId]
              : current.filter((id) => id !== productId)
          )

          if (result.message) {
            window.alert(result.message)
          }
        }
      } catch {
        setIds((current) =>
          wasWishlisted
            ? [...current, productId]
            : current.filter((id) => id !== productId)
        )
        window.alert("عملیات انجام نشد. دوباره تلاش کنید.")
      } finally {
        setPendingIds((current) =>
          current.filter((id) => id !== productId)
        )
      }
    },
    [ids, pathname, pendingIds, router]
  )

  const value = useMemo(
    () => ({ wishlistedIds: ids, isWishlisted, isPending, toggle }),
    [ids, isWishlisted, isPending, toggle]
  )

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  const context = useContext(WishlistContext)

  if (!context) {
    throw new Error("useWishlist must be used inside WishlistProvider")
  }

  return context
}
