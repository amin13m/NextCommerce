import {
  and,
  count,
  desc,
  eq,
  like,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import { productTags, tags } from "@/db/schema"

import { generateTagSlug } from "./slug"

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getTagsAdminRepository(
  search?: string,
  page = 1
) {
  const pageSize = 25
  const conditions: SQL[] = []

  if (search?.trim()) {
    const term = `%${search.trim()}%`
    conditions.push(
      or(like(tags.name, term), like(tags.slug, term)) as SQL
    )
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals] = await Promise.all([
    db
      .select({
        id: tags.id,
        name: tags.name,
        slug: tags.slug,
        createdAt: tags.createdAt,
        usageCount: sql<number>`(
          SELECT COUNT(*) FROM product_tags pt WHERE pt.tag_id = ${tags.id}
        )`,
      })
      .from(tags)
      .where(where)
      .orderBy(desc(tags.createdAt), desc(tags.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(tags).where(where),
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

export async function getAllTagsRepository() {
  return db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .orderBy(tags.name)
}

export async function getTagByIdRepository(id: number) {  return db
    .select()
    .from(tags)
    .where(eq(tags.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getTagNameConflictRepository(
  name: string,
  excludeId?: number
) {
  return db
    .select({ id: tags.id })
    .from(tags)
    .where(
      excludeId
        ? and(eq(tags.name, name), ne(tags.id, excludeId))
        : eq(tags.name, name)
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getTagSlugConflictRepository(
  slug: string,
  excludeId?: number
) {
  return db
    .select({ id: tags.id })
    .from(tags)
    .where(
      excludeId
        ? and(eq(tags.slug, slug), ne(tags.id, excludeId))
        : eq(tags.slug, slug)
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

/* ==========================================================================
   MUTATIONS
   ========================================================================== */

export async function renameTagRepository(
  id: number,
  name: string,
  slug: string
) {
  return db
    .update(tags)
    .set({ name, slug, updatedAt: new Date() })
    .where(eq(tags.id, id))
    .returning({ id: tags.id, name: tags.name, slug: tags.slug })
    .get()
}

export async function deleteTagRepository(id: number) {
  return db.transaction((tx) => {
    tx.delete(productTags).where(eq(productTags.tagId, id)).run()
    return tx
      .delete(tags)
      .where(eq(tags.id, id))
      .returning({ id: tags.id, name: tags.name })
      .get()
  })
}

export async function mergeTagsRepository(
  sourceId: number,
  targetId: number
) {
  return db.transaction((tx) => {
    const sourceRows = tx
      .select({ productId: productTags.productId })
      .from(productTags)
      .where(eq(productTags.tagId, sourceId))
      .all()

    for (const row of sourceRows) {
      tx.insert(productTags)
        .values({ productId: row.productId, tagId: targetId })
        .onConflictDoNothing()
        .run()
    }

    tx.delete(productTags).where(eq(productTags.tagId, sourceId)).run()

    const removed = tx
      .delete(tags)
      .where(eq(tags.id, sourceId))
      .returning({ id: tags.id, name: tags.name })
      .get()

    return { removed, moved: sourceRows.length }
  })
}

export function buildTagSlug(name: string) {
  return generateTagSlug(name)
}
