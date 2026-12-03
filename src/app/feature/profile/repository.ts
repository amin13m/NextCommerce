import { and, asc, desc, eq, isNull, ne } from "drizzle-orm"

import { db } from "@/db"
import { addresses, media, users } from "@/db/schema"
import type { AddressData, ProfileData } from "./types"

const profileColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  phone: users.phone,
  role: users.role,
  wallet: users.wallet,
  isActive: users.isActive,
  avatarMediaId: users.avatarMediaId,
  createdAt: users.createdAt,
}

export async function getProfileRepository(
  userId: number
): Promise<ProfileData | null> {
  const row = await db
    .select({
      ...profileColumns,
      avatarUrl: media.url,
    })
    .from(users)
    .leftJoin(media, eq(media.id, users.avatarMediaId))
    .where(and(eq(users.id, userId), eq(users.isActive, true)))
    .limit(1)

  return row[0] ?? null
}

export async function findProfileByEmailRepository(
  email: string,
  excludeUserId: number
) {
  const row = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email), ne(users.id, excludeUserId)))
    .limit(1)

  return row[0] ?? null
}

export async function updateProfileRepository(
  userId: number,
  data: {
    name: string
    email: string
    phone: string | null
  }
): Promise<ProfileData | null> {
  const row = await db
    .update(users)
    .set({
      name: data.name,
      email: data.email,
      phone: data.phone,
    })
    .where(eq(users.id, userId))
    .returning(profileColumns)

  return row[0] ?? null
}

export async function getAddressesRepository(
  userId: number
): Promise<AddressData[]> {
  const rows = await db
    .select({
      id: addresses.id,
      city: addresses.city,
      street: addresses.street,
      postalCode: addresses.postalCode,
      isDefault: addresses.isDefault,
    })
    .from(addresses)
    .where(and(eq(addresses.userId, userId), isNull(addresses.deletedAt)))
    .orderBy(desc(addresses.isDefault), asc(addresses.id))

  return rows.map((row) => ({
    ...row,
    isDefault: Boolean(row.isDefault),
  }))
}

export async function getAddressRepository(
  userId: number,
  addressId: number
): Promise<AddressData | null> {
  const row = await db
    .select({
      id: addresses.id,
      city: addresses.city,
      street: addresses.street,
      postalCode: addresses.postalCode,
      isDefault: addresses.isDefault,
    })
    .from(addresses)
    .where(
      and(
        eq(addresses.id, addressId),
        eq(addresses.userId, userId),
        isNull(addresses.deletedAt)
      )
    )
    .limit(1)

  if (!row[0]) return null

  return {
    ...row[0],
    isDefault: Boolean(row[0].isDefault),
  }
}

export async function countAddressesRepository(userId: number): Promise<number> {
  const rows = await db
    .select({ id: addresses.id })
    .from(addresses)
    .where(and(eq(addresses.userId, userId), isNull(addresses.deletedAt)))

  return rows.length
}

export function createAddressRepository(
  userId: number,
  data: {
    city: string
    street: string
    postalCode: string
    isDefault: boolean
  }
) {
  return db.transaction((tx) => {
    const count = tx
      .select({ id: addresses.id })
      .from(addresses)
      .where(and(eq(addresses.userId, userId), isNull(addresses.deletedAt)))
      .all()

    const makeDefault = data.isDefault || count.length === 0

    if (makeDefault) {
      tx.update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, userId))
        .run()
    }

    return tx
      .insert(addresses)
      .values({
        userId,
        city: data.city,
        street: data.street,
        postalCode: data.postalCode,
        isDefault: makeDefault,
      })
      .returning()
      .get()
  })
}

export function updateAddressRepository(
  userId: number,
  addressId: number,
  data: {
    city: string
    street: string
    postalCode: string
    isDefault: boolean
  }
) {
  return db.transaction((tx) => {
    if (data.isDefault) {
      tx.update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, userId))
        .run()
    }

    return tx
      .update(addresses)
      .set({
        city: data.city,
        street: data.street,
        postalCode: data.postalCode,
        isDefault: data.isDefault,
      })
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId),
          isNull(addresses.deletedAt)
        )
      )
      .returning()
      .get()
  })
}

export function deleteAddressRepository(userId: number, addressId: number) {
  return db.transaction((tx) => {
    const existing = tx
      .select({ id: addresses.id, isDefault: addresses.isDefault })
      .from(addresses)
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId),
          isNull(addresses.deletedAt)
        )
      )
      .get()

    if (!existing) return null

    const deleted = tx
      .update(addresses)
      .set({ deletedAt: new Date(), isDefault: false })
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId)
        )
      )
      .returning()
      .get()

    if (existing.isDefault) {
      const next = tx
        .select({ id: addresses.id })
        .from(addresses)
        .where(and(eq(addresses.userId, userId), isNull(addresses.deletedAt)))
        .orderBy(asc(addresses.id))
        .limit(1)
        .get()

      if (next) {
        tx.update(addresses)
          .set({ isDefault: true })
          .where(eq(addresses.id, next.id))
          .run()
      }
    }

    return deleted
  })
}

export function setDefaultAddressRepository(
  userId: number,
  addressId: number
) {
  return db.transaction((tx) => {
    const existing = tx
      .select({ id: addresses.id })
      .from(addresses)
      .where(
        and(
          eq(addresses.id, addressId),
          eq(addresses.userId, userId),
          isNull(addresses.deletedAt)
        )
      )
      .get()

    if (!existing) return null

    tx.update(addresses)
      .set({ isDefault: false })
      .where(eq(addresses.userId, userId))
      .run()

    return tx
      .update(addresses)
      .set({ isDefault: true })
      .where(eq(addresses.id, addressId))
      .returning()
      .get()
  })
}

/* ==========================================================================
   AVATAR
   ========================================================================== */

export async function setAvatarMediaRepository(
  userId: number,
  mediaId: number | null
) {
  const rows = await db
    .update(users)
    .set({ avatarMediaId: mediaId })
    .where(eq(users.id, userId))
    .returning({ id: users.id, avatarMediaId: users.avatarMediaId })

  return rows[0] ?? null
}

export async function getAvatarMediaRepository(userId: number) {
  const rows = await db
    .select({
      mediaId: users.avatarMediaId,
      path: media.path,
      url: media.url,
    })
    .from(users)
    .leftJoin(media, eq(media.id, users.avatarMediaId))
    .where(eq(users.id, userId))
    .limit(1)

  return rows[0] ?? null
}
