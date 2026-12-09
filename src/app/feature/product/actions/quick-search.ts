"use server"

import type { QuickSearchItem } from "@/app/feature/search/quick-types"

import { quickSearchProductsRepository } from "../repository"
import { getFinalPrice } from "../utils"

const MAX_RESULTS = 6

/**
 * Lightweight storefront navbar search. It reads a handful of columns straight
 * from the products table instead of running the full relevance engine, which
 * needs every matching product in memory.
 */
export async function quickSearchStorefront(
  raw: string
): Promise<QuickSearchItem[]> {
  const term = raw.trim().slice(0, 80)
  if (term.length < 2) return []

  const rows = await quickSearchProductsRepository(term, MAX_RESULTS)

  return rows.map((row) => ({
    id: `product-${row.id}`,
    kind: "product" as const,
    title: row.name,
    subtitle: row.brand?.trim() || `SKU: ${row.sku}`,
    href: `/products/${row.slug}`,
    imageUrl: row.imageUrl,
    price: getFinalPrice(row.price, row.discount ?? 0),
  }))
}