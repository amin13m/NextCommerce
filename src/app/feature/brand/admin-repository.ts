import {
  and,
  count,
  desc,
  eq,
  isNull,
  like,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import { brands, media, products } from "@/db/schema"

export interface BrandAdminQuery {
  search?: string
  page?: number
}

function productCountExpr() {
  return sql<number>`(
    SELECT COUNT(*) FROM products p
    WHERE p.deleted_at IS NULL
      AND (
        p.brand_id = ${brands.id}
        OR (p.brand_id IS NULL AND LOWER(TRIM(p.brand)) = LOWER(TRIM(${brands.name})))
      )
  )`
}

export async function getBrandsAdminRepository(query: BrandAdminQuery) {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = 20
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(like(brands.name, term), like(brands.slug, term)) as SQL
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: brands.id,
        name: brands.name,
        slug: brands.slug,
        description: brands.description,
        website: brands.website,
        logoMediaId: brands.logoMediaId,
        logoUrl: media.url,
        seoTitle: brands.seoTitle,
        seoDescription: brands.seoDescription,
        isActive: brands.isActive,
        createdAt: brands.createdAt,
        productCount: productCountExpr(),
      })
      .from(brands)
      .leftJoin(media, eq(media.id, brands.logoMediaId))
      .where(where)
      .orderBy(desc(brands.createdAt), desc(brands.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(brands).where(where),
  ])

  return {
    rows: rows.map((row) => ({
      ...row,
      isActive: Boolean(row.isActive),
      productCount: Number(row.productCount),
    })),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getBrandByIdAdminRepository(id: number) {
  const row = await db
    .select({
      id: brands.id,
      name: brands.name,
      slug: brands.slug,
      description: brands.description,
      website: brands.website,
      logoMediaId: brands.logoMediaId,
      logoUrl: media.url,
      seoTitle: brands.seoTitle,
      seoDescription: brands.seoDescription,
      isActive: brands.isActive,
      createdAt: brands.createdAt,
      productCount: productCountExpr(),
    })
    .from(brands)
    .leftJoin(media, eq(media.id, brands.logoMediaId))
    .where(eq(brands.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  return row
    ? {
        ...row,
        isActive: Boolean(row.isActive),
        productCount: Number(row.productCount),
      }
    : null
}

export async function getBrandNameConflictRepository(
  name: string,
  excludeId?: number
) {
  return db
    .select({ id: brands.id })
    .from(brands)
    .where(
      excludeId
        ? and(eq(brands.name, name), ne(brands.id, excludeId))
        : eq(brands.name, name)
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getBrandSlugConflictRepository(
  slug: string,
  excludeId?: number
) {
  return db
    .select({ id: brands.id })
    .from(brands)
    .where(
      excludeId
        ? and(eq(brands.slug, slug), ne(brands.id, excludeId))
        : eq(brands.slug, slug)
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function createBrandAdminRepository(input: {
  name: string
  slug: string
  description: string | null
  website: string | null
  logoMediaId: number | null
  seoTitle: string | null
  seoDescription: string | null
  isActive: boolean
}) {
  return db.transaction((tx) => {
    const created = tx
      .insert(brands)
      .values(input)
      .returning({ id: brands.id, name: brands.name })
      .get()

    tx.update(products)
      .set({ brandId: created.id, updatedAt: new Date() })
      .where(
        and(
          isNull(products.brandId),
          sql`LOWER(TRIM(${products.brand})) = LOWER(TRIM(${input.name}))`,
          isNull(products.deletedAt)
        )
      )
      .run()

    return created
  })
}

export async function updateBrandAdminRepository(
  id: number,
  input: {
    name: string
    slug: string
    description: string | null
    website: string | null
    logoMediaId: number | null
    seoTitle: string | null
    seoDescription: string | null
    isActive: boolean
  }
) {
  return db.transaction((tx) => {
    const updated = tx
      .update(brands)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(brands.id, id))
      .returning({ id: brands.id, name: brands.name })
      .get()

    if (!updated) return null

    tx.update(products)
      .set({ brandId: id, updatedAt: new Date() })
      .where(
        and(
          sql`LOWER(TRIM(${products.brand})) = LOWER(TRIM(${input.name}))`,
          isNull(products.deletedAt)
        )
      )
      .run()

    return updated
  })
}

export async function setBrandActiveAdminRepository(
  id: number,
  isActive: boolean
) {
  return db
    .update(brands)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(brands.id, id))
    .returning({ id: brands.id, name: brands.name })
    .get()
}

export async function deleteBrandAdminRepository(id: number) {
  return db.transaction((tx) => {
    const linked = tx
      .select({ total: count() })
      .from(products)
      .where(and(eq(products.brandId, id), isNull(products.deletedAt)))
      .get()

    if (Number(linked?.total ?? 0) > 0) {
      return { ok: false as const, productCount: Number(linked?.total ?? 0) }
    }

    const deleted = tx
      .delete(brands)
      .where(eq(brands.id, id))
      .returning({ id: brands.id, name: brands.name })
      .get()

    return { ok: true as const, deleted }
  })
}

export async function getBrandProductsRepository(
  brandId: number,
  brandName: string
) {
  return db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      price: products.price,
      stock: products.stock,
      status: products.status,
    })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        or(
          eq(products.brandId, brandId),
          and(
            isNull(products.brandId),
            sql`LOWER(TRIM(${products.brand})) = LOWER(TRIM(${brandName}))`
          )
        )
      )
    )
    .orderBy(products.name)
    .limit(50)
}
