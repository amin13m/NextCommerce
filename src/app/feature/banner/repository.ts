import {
  and,
  asc,
  desc,
  eq,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm"

import { db } from "@/db"
import { banners, media } from "@/db/schema"

import type {
  AdminBannerListItem,
  BannerInput,
  BannerPlacement,
  StorefrontBanner,
} from "./types"

export async function getBannersRepository(): Promise<AdminBannerListItem[]> {
  const rows = await db
    .select({
      id: banners.id,
      title: banners.title,
      subtitle: banners.subtitle,
      mediaId: banners.mediaId,
      imageUrl: sql<string | null>`COALESCE(${banners.imageUrl}, ${media.url})`,
      linkUrl: banners.linkUrl,
      placement: banners.placement,
      sortOrder: banners.sortOrder,
      isActive: banners.isActive,
      startsAt: banners.startsAt,
      endsAt: banners.endsAt,
      createdAt: banners.createdAt,
    })
    .from(banners)
    .leftJoin(media, eq(media.id, banners.mediaId))
    .orderBy(banners.placement, asc(banners.sortOrder), desc(banners.id))

  return rows.map((row) => ({
    ...row,
    placement: row.placement as BannerPlacement,
    isActive: Boolean(row.isActive),
  }))
}

export async function getBannerByIdRepository(id: number) {
  const row = await db
    .select()
    .from(banners)
    .where(eq(banners.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  return row
    ? { ...row, placement: row.placement as BannerPlacement }
    : null
}

export async function createBannerRepository(input: BannerInput) {
  return db.transaction((tx) => {
    if (input.isActive !== false) {
      tx.update(banners)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(banners.placement, input.placement))
        .run()
    }

    return tx
      .insert(banners)
      .values({
        title: input.title,
        subtitle: input.subtitle ?? null,
        mediaId: input.mediaId ?? null,
        imageUrl: input.imageUrl ?? null,
        linkUrl: input.linkUrl ?? null,
        placement: input.placement,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
      })
      .returning({ id: banners.id })
      .get()
  })
}

export async function updateBannerRepository(id: number, input: BannerInput) {
  return db.transaction((tx) => {
    if (input.isActive !== false) {
      tx.update(banners)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(
            eq(banners.placement, input.placement),
            sql`${banners.id} <> ${id}`
          )
        )
        .run()
    }

    return tx
      .update(banners)
      .set({
        title: input.title,
        subtitle: input.subtitle ?? null,
        mediaId: input.mediaId ?? null,
        imageUrl: input.imageUrl ?? null,
        linkUrl: input.linkUrl ?? null,
        placement: input.placement,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
        startsAt: input.startsAt ?? null,
        endsAt: input.endsAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(banners.id, id))
      .returning({ id: banners.id })
      .get()
  })
}

export async function deleteBannerRepository(id: number) {
  return db
    .delete(banners)
    .where(eq(banners.id, id))
    .returning({ id: banners.id, title: banners.title })
    .get()
}

export async function setBannerActiveRepository(
  id: number,
  isActive: boolean
) {
  return db.transaction((tx) => {
    const target = tx
      .select({ id: banners.id, placement: banners.placement })
      .from(banners)
      .where(eq(banners.id, id))
      .get()

    if (!target) return null

    if (isActive) {
      tx.update(banners)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(banners.placement, target.placement))
        .run()
    }

    return tx
      .update(banners)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(banners.id, id))
      .returning({ id: banners.id })
      .get()
  })
}

export async function getActiveBannersRepository(
  placement: BannerPlacement
): Promise<StorefrontBanner[]> {
  const now = new Date()

  const rows = await db
    .select({
      id: banners.id,
      title: banners.title,
      subtitle: banners.subtitle,
      imageUrl: sql<string | null>`COALESCE(${banners.imageUrl}, ${media.url})`,
      linkUrl: banners.linkUrl,
    })
    .from(banners)
    .leftJoin(media, eq(media.id, banners.mediaId))
    .where(
      and(
        eq(banners.placement, placement),
        eq(banners.isActive, true),
        or(isNull(banners.startsAt), lte(banners.startsAt, now)),
        or(isNull(banners.endsAt), sql`${banners.endsAt} >= ${Math.floor(
          now.getTime() / 1000
        )}`)
      )
    )
    .orderBy(asc(banners.sortOrder), desc(banners.id))
    .limit(1)

  return rows
}
