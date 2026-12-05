import {
  and,
  desc,
  eq,
  isNull,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  addresses,
  orders,
  users,
} from "@/db/schema"

import type { CustomerListQuery } from "./types"

/* ==========================================================================
   LIST
   ========================================================================== */

function buildConditions(query: CustomerListQuery): SQL[] {
  const conditions: SQL[] = [eq(users.role, "user")]

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`

    conditions.push(
      or(
        like(users.name, term),
        like(users.email, term)
      ) as SQL
    )
  }

  if (query.status === "active") {
    conditions.push(eq(users.isActive, true))
  } else if (query.status === "inactive") {
    conditions.push(eq(users.isActive, false))
  }

  return conditions
}

export async function getCustomersRepository(query: CustomerListQuery) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 50)

  const conditions = buildConditions(query)
  const where = and(...conditions)

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      isActive: users.isActive,
      createdAt: users.createdAt,
      orderCount: sql<number>`(
        SELECT COUNT(*) FROM orders o
        WHERE o.user_id = ${users.id}
      )`,
      totalSpent: sql<number>`(
        SELECT COALESCE(SUM(o.total), 0) FROM orders o
        WHERE o.user_id = ${users.id}
          AND o.status IN ('paid','processing','shipped','delivered')
      )`,
      lastOrderAt: sql<number | null>`(
        SELECT MAX(o.created_at) FROM orders o
        WHERE o.user_id = ${users.id}
      )`,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(users)
    .where(where)

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

/* ==========================================================================
   DETAIL
   ========================================================================== */

export async function getCustomerByIdRepository(id: number) {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      wallet: users.wallet,
      isActive: users.isActive,
      createdAt: users.createdAt,
      orderCount: sql<number>`(
        SELECT COUNT(*) FROM orders o
        WHERE o.user_id = ${users.id}
      )`,
      totalSpent: sql<number>`(
        SELECT COALESCE(SUM(o.total), 0) FROM orders o
        WHERE o.user_id = ${users.id}
          AND o.status IN ('paid','processing','shipped','delivered')
      )`,
      paidOrders: sql<number>`(
        SELECT COUNT(*) FROM orders o
        WHERE o.user_id = ${users.id}
          AND o.status IN ('paid','processing','shipped','delivered')
      )`,
      canceledOrders: sql<number>`(
        SELECT COUNT(*) FROM orders o
        WHERE o.user_id = ${users.id}
          AND o.status = 'canceled'
      )`,
      lastOrderAt: sql<number | null>`(
        SELECT MAX(o.created_at) FROM orders o
        WHERE o.user_id = ${users.id}
      )`,
    })
    .from(users)
    .where(
      and(
        eq(users.id, id),
        eq(users.role, "user")
      )
    )
    .limit(1)

  const customer = rows[0]

  if (!customer) {
    return null
  }

  const [customerAddresses, customerOrders] = await Promise.all([
    db
      .select({
        id: addresses.id,
        city: addresses.city,
        street: addresses.street,
        postalCode: addresses.postalCode,
        isDefault: addresses.isDefault,
      })
      .from(addresses)
      .where(and(eq(addresses.userId, id), isNull(addresses.deletedAt)))
      .orderBy(desc(addresses.isDefault), addresses.id),

    db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        itemCount: sql<number>`(
          SELECT COALESCE(SUM(oi.quantity), 0)
          FROM order_items oi
          WHERE oi.order_id = ${orders.id}
        )`,
      })
      .from(orders)
      .where(eq(orders.userId, id))
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(50),
  ])

  return {
    row: customer,
    addresses: customerAddresses,
    orders: customerOrders,
  }
}

/* ==========================================================================
   ACTIVATION
   ========================================================================== */

export async function setCustomerActiveRepository(
  id: number,
  isActive: boolean
) {
  const [customer] = await db
    .update(users)
    .set({ isActive })
    .where(
      and(
        eq(users.id, id),
        eq(users.role, "user")
      )
    )
    .returning()

  return customer
}
