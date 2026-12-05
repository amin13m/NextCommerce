import {
  and,
  desc,
  eq,
  isNull,
  ne,
  sql,
} from "drizzle-orm"

import { db } from "@/db"
import {
  addresses,
  customerNotes,
  users,
  walletTransactions,
} from "@/db/schema"

export interface CustomerProfileInput {
  name: string
  email: string
  phone: string | null
}

export interface AddressInput {
  id?: number
  city: string
  street: string
  postalCode: string
  isDefault: boolean
}

export async function getCustomerAccountRepository(id: number) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      wallet: users.wallet,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(eq(users.id, id), eq(users.role, "user")))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function getCustomerEmailConflictRepository(
  email: string,
  excludeId: number
) {
  return db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email), ne(users.id, excludeId)))
    .limit(1)
    .then((rows) => rows[0] ?? null)
}

export async function updateCustomerProfileRepository(
  id: number,
  input: CustomerProfileInput
) {
  return db
    .update(users)
    .set({ name: input.name, email: input.email, phone: input.phone })
    .where(and(eq(users.id, id), eq(users.role, "user")))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
    })
    .get()
}

/* ==========================================================================
   ADDRESSES
   ========================================================================== */

export async function getCustomerAddressesRepository(userId: number) {
  return db
    .select({
      id: addresses.id,
      city: addresses.city,
      street: addresses.street,
      postalCode: addresses.postalCode,
      isDefault: addresses.isDefault,
    })
    .from(addresses)
    .where(and(eq(addresses.userId, userId), isNull(addresses.deletedAt)))
    .orderBy(desc(addresses.isDefault), addresses.id)
}

export async function saveCustomerAddressRepository(
  userId: number,
  input: AddressInput
) {
  return db.transaction((tx) => {
    if (input.isDefault) {
      tx.update(addresses)
        .set({ isDefault: false })
        .where(
          and(eq(addresses.userId, userId), isNull(addresses.deletedAt))
        )
        .run()
    }

    if (input.id) {
      const updated = tx
        .update(addresses)
        .set({
          city: input.city,
          street: input.street,
          postalCode: input.postalCode,
          isDefault: input.isDefault,
        })
        .where(
          and(
            eq(addresses.id, input.id),
            eq(addresses.userId, userId),
            isNull(addresses.deletedAt)
          )
        )
        .returning({ id: addresses.id })
        .get()

      return updated ? { id: updated.id } : null
    }

    const created = tx
      .insert(addresses)
      .values({
        userId,
        city: input.city,
        street: input.street,
        postalCode: input.postalCode,
        isDefault: input.isDefault,
      })
      .returning({ id: addresses.id })
      .get()

    return created ? { id: created.id } : null
  })
}

export async function deleteCustomerAddressRepository(
  userId: number,
  addressId: number
) {
  return db
    .update(addresses)
    .set({ deletedAt: new Date(), isDefault: false })
    .where(
      and(
        eq(addresses.id, addressId),
        eq(addresses.userId, userId),
        isNull(addresses.deletedAt)
      )
    )
    .returning({ id: addresses.id })
    .get()
}

/* ==========================================================================
   NOTES
   ========================================================================== */

export async function getCustomerNotesRepository(userId: number) {
  return db
    .select({
      id: customerNotes.id,
      note: customerNotes.note,
      createdAt: customerNotes.createdAt,
      authorName: sql<string | null>`(
        SELECT u.name FROM users u WHERE u.id = ${customerNotes.authorId}
      )`,
    })
    .from(customerNotes)
    .where(eq(customerNotes.userId, userId))
    .orderBy(desc(customerNotes.createdAt), desc(customerNotes.id))
}

export async function createCustomerNoteRepository(
  userId: number,
  authorId: number,
  note: string
) {
  return db
    .insert(customerNotes)
    .values({ userId, authorId, note })
    .returning({ id: customerNotes.id })
    .get()
}

export async function deleteCustomerNoteRepository(
  userId: number,
  noteId: number
) {
  return db
    .delete(customerNotes)
    .where(
      and(
        eq(customerNotes.id, noteId),
        eq(customerNotes.userId, userId)
      )
    )
    .returning({ id: customerNotes.id })
    .get()
}

/* ==========================================================================
   WALLET (APPEND-ONLY LEDGER)
   ========================================================================== */

export async function getWalletTransactionsRepository(userId: number) {
  return db
    .select({
      id: walletTransactions.id,
      amount: walletTransactions.amount,
      balanceAfter: walletTransactions.balanceAfter,
      reason: walletTransactions.reason,
      sourceType: walletTransactions.sourceType,
      createdAt: walletTransactions.createdAt,
      actorName: sql<string | null>`(
        SELECT u.name FROM users u WHERE u.id = ${walletTransactions.actorId}
      )`,
    })
    .from(walletTransactions)
    .where(eq(walletTransactions.userId, userId))
    .orderBy(desc(walletTransactions.createdAt), desc(walletTransactions.id))
    .limit(100)
}

/**
 * Applies a wallet delta inside a transaction and writes the immutable ledger
 * row. A negative resulting balance is rejected so credits cannot be spent
 * twice.
 */
export async function adjustCustomerWalletRepository(
  userId: number,
  amount: number,
  reason: string,
  actorId: number
) {
  return db.transaction((tx) => {
    const customer = tx
      .select({ id: users.id, wallet: users.wallet })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.role, "user")))
      .get()

    if (!customer) {
      return { ok: false as const, reason: "not_found" as const }
    }

    const nextBalance = Number(customer.wallet) + amount

    if (nextBalance < 0) {
      return { ok: false as const, reason: "insufficient" as const }
    }

    tx.update(users)
      .set({ wallet: nextBalance })
      .where(eq(users.id, userId))
      .run()

    const entry = tx
      .insert(walletTransactions)
      .values({
        userId,
        amount,
        balanceAfter: nextBalance,
        reason,
        sourceType: "adjustment",
        actorId,
      })
      .returning({ id: walletTransactions.id })
      .get()

    return {
      ok: true as const,
      entryId: entry.id,
      previousBalance: Number(customer.wallet),
      balanceAfter: nextBalance,
    }
  })
}
