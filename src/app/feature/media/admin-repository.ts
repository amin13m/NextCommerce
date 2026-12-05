import {
  and,
  desc,
  eq,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import { media } from "@/db/schema"

import type { MediaLibraryQuery, MediaUsage } from "./admin-types"

const usageCount = sql<number>`(
  (SELECT COUNT(*) FROM product_media pm WHERE pm.media_id = ${media.id})
  + (SELECT COUNT(*) FROM brands b WHERE b.logo_media_id = ${media.id})
  + (SELECT COUNT(*) FROM banners bn WHERE bn.media_id = ${media.id})
  + (SELECT COUNT(*) FROM users u WHERE u.avatar_media_id = ${media.id})
  + (SELECT COUNT(*) FROM categories c WHERE c.image = ${media.url})
)`

function buildConditions(query: MediaLibraryQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(media.originalName, term),
        like(media.filename, term)
      ) as SQL
    )
  }

  if (query.mediaType && query.mediaType !== "all") {
    conditions.push(eq(media.mediaType, query.mediaType))
  }

  if (query.usage === "used") {
    conditions.push(sql`${usageCount} > 0`)
  } else if (query.usage === "orphan") {
    conditions.push(sql`${usageCount} = 0`)
  }

  return conditions
}

export async function getMediaLibraryRepository(query: MediaLibraryQuery) {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = 24
  const conditions = buildConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: media.id,
        filename: media.filename,
        originalName: media.originalName,
        mediaType: media.mediaType,
        url: media.url,
        createdAt: media.createdAt,
        usageCount,
      })
      .from(media)
      .where(where)
      .orderBy(desc(media.createdAt), desc(media.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: sql<number>`COUNT(*)` }).from(media).where(where),
  ])

  return {
    rows: rows.map((row) => ({
      ...row,
      usageCount: Number(row.usageCount),
    })),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getMediaUsageRepository(
  mediaId: number
): Promise<MediaUsage[]> {
  const row = await db
    .select({
      id: media.id,
      url: media.url,
    })
    .from(media)
    .where(eq(media.id, mediaId))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!row) return []

  const usages: MediaUsage[] = []

  const productRows = await db.all<{ id: number; name: string }>(
    sql`SELECT p.id, p.name FROM product_media pm
        JOIN products p ON p.id = pm.product_id
        WHERE pm.media_id = ${mediaId}`
  )

  for (const product of productRows) {
    usages.push({
      type: "product",
      id: product.id,
      label: product.name,
      href: `/admin/products/${product.id}/edit`,
    })
  }

  const brandRows = await db.all<{ id: number; name: string }>(
    sql`SELECT id, name FROM brands WHERE logo_media_id = ${mediaId}`
  )

  for (const brand of brandRows) {
    usages.push({
      type: "brand",
      id: brand.id,
      label: brand.name,
      href: `/admin/brands`,
    })
  }

  const bannerRows = await db.all<{ id: number; title: string }>(
    sql`SELECT id, title FROM banners WHERE media_id = ${mediaId}`
  )

  for (const banner of bannerRows) {
    usages.push({
      type: "banner",
      id: banner.id,
      label: banner.title,
      href: `/admin/content`,
    })
  }

  const userRows = await db.all<{ id: number; name: string }>(
    sql`SELECT id, name FROM users WHERE avatar_media_id = ${mediaId}`
  )

  for (const user of userRows) {
    usages.push({
      type: "avatar",
      id: user.id,
      label: user.name,
      href: `/admin/customers/${user.id}`,
    })
  }

  const categoryRows = await db.all<{ id: number; name: string }>(
    sql`SELECT id, name FROM categories WHERE image = ${row.url}`
  )

  for (const category of categoryRows) {
    usages.push({
      type: "category",
      id: category.id,
      label: category.name,
      href: `/admin/categories/${category.id}/edit`,
    })
  }

  return usages
}

export async function getMediaByIdRepository(id: number) {
  return db
    .select()
    .from(media)
    .where(eq(media.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getOrphanMediaRepository(
  olderThan?: Date
): Promise<Array<{ id: number; path: string; url: string }>> {
  const conditions: SQL[] = [sql`${usageCount} = 0`]

  if (olderThan) {
    conditions.push(sql`${media.createdAt} < ${olderThan}`)
  }

  return db
    .select({
      id: media.id,
      path: media.path,
      url: media.url,
    })
    .from(media)
    .where(and(...conditions))
}

export async function getMediaCountsRepository() {
  const totals = await db
    .select({
      total: sql<number>`COUNT(*)`,
      used: sql<number>`SUM(CASE WHEN ${usageCount} > 0 THEN 1 ELSE 0 END)`,
      orphan: sql<number>`SUM(CASE WHEN ${usageCount} = 0 THEN 1 ELSE 0 END)`,
    })
    .from(media)

  return {
    total: Number(totals[0]?.total ?? 0),
    used: Number(totals[0]?.used ?? 0),
    orphan: Number(totals[0]?.orphan ?? 0),
  }
}
