import { sql } from "drizzle-orm"

import { db } from "@/db"

/** Rows per section for the full search page; quick search passes a smaller cap. */
const DEFAULT_HIT_LIMIT = 8

export interface SearchHit {
  id: number
  title: string
  subtitle: string | null
  href: string
}

export async function searchOrders(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    total: number
    status: string
    name: string
  }>(sql`
    SELECT o.id, o.total, o.status, u.name
    FROM orders o
    JOIN users u ON u.id = o.user_id
    WHERE CAST(o.id AS TEXT) LIKE ${like}
       OR u.name LIKE ${like}
       OR u.email LIKE ${like}
    ORDER BY o.id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: `سفارش #${row.id}`,
    subtitle: `${row.name} — ${row.status}`,
    href: `/admin/orders/${row.id}`,
  }))
}

export async function searchProducts(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    name: string
    sku: string | null
    stock: number
  }>(sql`
    SELECT id, name, sku, stock
    FROM products
    WHERE deleted_at IS NULL
      AND (name LIKE ${like} OR sku LIKE ${like} OR slug LIKE ${like})
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.name,
    subtitle: `SKU: ${row.sku ?? "—"} — موجودی ${row.stock}`,
    href: `/admin/products/${row.id}/edit`,
  }))
}

export async function searchCustomers(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    name: string
    email: string
  }>(sql`
    SELECT id, name, email
    FROM users
    WHERE role = 'user'
      AND (name LIKE ${like} OR email LIKE ${like} OR phone LIKE ${like})
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.name,
    subtitle: row.email,
    href: `/admin/customers/${row.id}`,
  }))
}

export async function searchCoupons(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    code: string
    percent: number
    is_active: number
  }>(sql`
    SELECT id, code, percent, is_active
    FROM coupons
    WHERE code LIKE ${like} OR description LIKE ${like}
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.code,
    subtitle: `${row.percent}٪ — ${row.is_active ? "فعال" : "غیرفعال"}`,
    href: `/admin/discounts/${row.id}`,
  }))
}

export async function searchMessages(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    subject: string
    name: string
    status: string
  }>(sql`
    SELECT id, subject, name, status
    FROM contact_messages
    WHERE name LIKE ${like} OR email LIKE ${like} OR subject LIKE ${like} OR message LIKE ${like}
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.subject,
    subtitle: `${row.name} — ${row.status}`,
    href: `/admin/messages/${row.id}`,
  }))
}

export async function searchReviews(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{
    id: number
    product_name: string
    name: string
    status: string
    comment: string | null
  }>(sql`
    SELECT r.id, p.name AS product_name, u.name, r.status, r.comment
    FROM reviews r
    JOIN products p ON p.id = r.product_id
    JOIN users u ON u.id = r.user_id
    WHERE r.comment LIKE ${like} OR p.name LIKE ${like} OR u.name LIKE ${like}
    ORDER BY r.id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: `نظر ${row.product_name}`,
    subtitle: `${row.name} — ${row.status}`,
    href: `/admin/reviews?search=${encodeURIComponent(term)}`,
  }))
}

export async function searchBrands(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{ id: number; name: string }>(sql`
    SELECT id, name FROM brands
    WHERE deleted_at IS NULL AND (name LIKE ${like} OR slug LIKE ${like})
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.name,
    subtitle: "برند",
    href: `/admin/brands/${row.id}`,
  }))
}

export async function searchTags(
  term: string,
  limit = DEFAULT_HIT_LIMIT
): Promise<SearchHit[]> {
  const like = `%${term}%`
  const rows = await db.all<{ id: number; name: string; slug: string }>(sql`
    SELECT id, name, slug FROM tags
    WHERE name LIKE ${like} OR slug LIKE ${like}
    ORDER BY id DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    id: Number(row.id),
    title: row.name,
    subtitle: row.slug,
    href: `/admin/tags?search=${encodeURIComponent(term)}`,
  }))
}
