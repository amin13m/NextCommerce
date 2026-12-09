/**
 * Shared, client-safe shape of a navbar quick-search result. Both the storefront
 * and the admin panel return this exact payload so one dropdown component can
 * render either surface without shipping server-only types to the browser.
 */
export type QuickSearchKind =
  | "product"
  | "order"
  | "customer"
  | "coupon"
  | "message"
  | "review"
  | "brand"
  | "tag"

export interface QuickSearchItem {
  id: string
  kind: QuickSearchKind
  title: string
  subtitle: string | null
  href: string
  imageUrl?: string | null
  /** Final (discounted) price in Toman; only set for product results. */
  price?: number | null
}

export type QuickSearchStatus = "idle" | "loading" | "success" | "error"