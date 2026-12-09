"use server"

import { hasPermission } from "@/app/feature/auth/access"
import { getCurrentUser } from "@/app/feature/auth/auth"

import type { QuickSearchItem, QuickSearchKind } from "../quick-types"
import {
  searchBrands,
  searchCoupons,
  searchCustomers,
  searchMessages,
  searchOrders,
  searchProducts,
  searchReviews,
  searchTags,
  type SearchHit,
} from "../repository"

const MAX_RESULTS = 6
const PER_GROUP = 2

type Runner = (term: string, limit?: number) => Promise<SearchHit[]>

const GROUPS: Array<{
  permission: string
  kind: QuickSearchKind
  run: Runner
}> = [
  { permission: "orders.view", kind: "order", run: searchOrders },
  { permission: "products.view", kind: "product", run: searchProducts },
  { permission: "customers.view", kind: "customer", run: searchCustomers },
  { permission: "discounts.view", kind: "coupon", run: searchCoupons },
  { permission: "messages.view", kind: "message", run: searchMessages },
  { permission: "reviews.view", kind: "review", run: searchReviews },
  { permission: "brands.view", kind: "brand", run: searchBrands },
  { permission: "tags.view", kind: "tag", run: searchTags },
]

/**
 * Navbar quick search for the admin panel. Reuses the existing permission-aware
 * search queries and only asks each permitted section for two rows, so the
 * dropdown stays a handful of small indexed-ish lookups instead of the full
 * global search page.
 */
export async function quickSearchAdmin(raw: string): Promise<QuickSearchItem[]> {
  const term = raw.trim().slice(0, 80)
  if (term.length < 2) return []

  const user = await getCurrentUser()
  if (!user) return []

  const groups = await Promise.all(
    GROUPS.filter((group) => hasPermission(user, group.permission)).map(
      async (group) => {
        try {
          const hits = await group.run(term, PER_GROUP)

          return hits.slice(0, PER_GROUP).map((hit) => ({
            id: `${group.kind}-${hit.id}`,
            kind: group.kind,
            title: hit.title,
            subtitle: hit.subtitle,
            href: hit.href,
          }))
        } catch {
          // One failing section must not blank out the whole dropdown.
          return []
        }
      }
    )
  )

  return groups.flat().slice(0, MAX_RESULTS)
}