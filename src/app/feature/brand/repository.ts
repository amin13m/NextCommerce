import {
  and,
  asc,
  desc,
  eq,
  isNotNull,
  isNull,
  like,
  ne,
  sql,
} from "drizzle-orm"

import { db } from "@/db"
import { products } from "@/db/schema"

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\u0600-\u06FF\w-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export async function getBrandsRepository(search?: string) {
  const conditions = [
    isNull(products.deletedAt),
    isNotNull(products.brand),
    ne(products.brand, ""),
  ]

  if (search?.trim()) {
    conditions.push(like(products.brand, `%${search.trim()}%`))
  }

  const rows = await db
    .select({
      name: products.brand,
      productCount: sql<number>`COUNT(*)`,
      activeCount: sql<number>`COALESCE(SUM(CASE WHEN ${products.status} = 'active' THEN 1 ELSE 0 END), 0)`,
      totalStock: sql<number>`COALESCE(SUM(${products.stock}), 0)`,
    })
    .from(products)
    .where(and(...conditions))
    .groupBy(products.brand)
    .orderBy(desc(sql`COUNT(*)`), asc(products.brand))

  return rows
}

export async function getBrandTotalsRepository() {
  const rows = await db
    .select({
      totalBrands: sql<number>`COUNT(DISTINCT ${products.brand})`,
      brandedProducts: sql<number>`COUNT(*)`,
    })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        isNotNull(products.brand),
        ne(products.brand, "")
      )
    )

  return rows[0]
}

export async function brandExistsRepository(
  name: string,
  excludeName?: string
): Promise<boolean> {
  const rows = await db
    .select({ name: products.brand })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        isNotNull(products.brand),
        sql`LOWER(${products.brand}) = LOWER(${name})`,
        excludeName
          ? sql`${products.brand} <> ${excludeName}`
          : undefined
      )
    )
    .limit(1)

  return rows.length > 0
}

export async function renameBrandRepository(
  from: string,
  to: string
) {
  const result = await db
    .update(products)
    .set({
      brand: to,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(products.brand, from),
        isNull(products.deletedAt)
      )
    )
    .run()

  return result.changes
}

export async function deleteBrandRepository(name: string) {
  const result = await db
    .update(products)
    .set({
      brand: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(products.brand, name),
        isNull(products.deletedAt)
      )
    )
    .run()

  return result.changes
}

export { slugify }
