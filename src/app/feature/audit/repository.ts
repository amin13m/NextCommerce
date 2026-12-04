import {
  and,
  desc,
  eq,
  gte,
  like,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogCleanups,
  adminLogs,
  users,
} from "@/db/schema"

import type { AuditLogQuery } from "./types"

function buildConditions(
  query: AuditLogQuery,
  range: { from?: Date; to?: Date }
): SQL[] {
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`

    conditions.push(
      or(
        like(users.name, term),
        like(adminLogs.action, term),
        like(adminLogs.entity, term),
        like(adminLogs.description, term),
        like(sql`CAST(${adminLogs.entityId} AS TEXT)`, term),
        like(sql`CAST(${adminLogs.id} AS TEXT)`, term)
      ) as SQL
    )
  }

  if (query.action && query.action !== "all") {
    conditions.push(eq(adminLogs.action, query.action))
  }

  if (query.entity && query.entity !== "all") {
    conditions.push(eq(adminLogs.entity, query.entity))
  }

  if (range.from) {
    conditions.push(gte(adminLogs.createdAt, range.from))
  }

  if (range.to) {
    conditions.push(lte(adminLogs.createdAt, range.to))
  }

  return conditions
}

export async function getAuditLogsRepository(
  query: AuditLogQuery,
  range: { from?: Date; to?: Date }
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 100)

  const conditions = buildConditions(query, range)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const items = await db
    .select({
      id: adminLogs.id,
      adminId: adminLogs.adminId,
      adminName: users.name,
      action: adminLogs.action,
      entity: adminLogs.entity,
      entityId: adminLogs.entityId,
      description: adminLogs.description,
      metadata: adminLogs.metadata,
      createdAt: adminLogs.createdAt,
    })
    .from(adminLogs)
    .leftJoin(users, eq(users.id, adminLogs.adminId))
    .where(where)
    .orderBy(desc(adminLogs.createdAt), desc(adminLogs.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(adminLogs)
    .leftJoin(users, eq(users.id, adminLogs.adminId))
    .where(where)

  const actionRows = await db
    .selectDistinct({ action: adminLogs.action })
    .from(adminLogs)
    .orderBy(adminLogs.action)

  const entityRows = await db
    .selectDistinct({ entity: adminLogs.entity })
    .from(adminLogs)
    .orderBy(adminLogs.entity)

  return {
    rows: items,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
    actions: actionRows.map((row) => row.action),
    entities: entityRows.map((row) => row.entity),
  }
}

export async function getAuditLogByIdRepository(id: number) {
  const rows = await db
    .select({
      id: adminLogs.id,
      adminId: adminLogs.adminId,
      adminName: users.name,
      action: adminLogs.action,
      entity: adminLogs.entity,
      entityId: adminLogs.entityId,
      description: adminLogs.description,
      metadata: adminLogs.metadata,
      createdAt: adminLogs.createdAt,
    })
    .from(adminLogs)
    .leftJoin(users, eq(users.id, adminLogs.adminId))
    .where(eq(adminLogs.id, id))
    .limit(1)

  return rows[0] ?? null
}

/* ==========================================================================
   CLEANUP
   ========================================================================== */

/**
 * Deletes audit rows strictly older than the cutoff. Cleanup evidence is
 * written to the append-only `admin_log_cleanups` table and a fresh
 * AUDIT_LOGS_CLEANED entry is added to admin_logs. Cleanup rows themselves are
 * excluded from deletion so the trail of who cleaned what can never disappear.
 */
export function cleanupAuditLogsRepository(
  adminId: number,
  cutoffAt: Date,
  note?: string
) {
  return db.transaction((tx) => {
    const deletable = and(
      lt(adminLogs.createdAt, cutoffAt),
      ne(adminLogs.action, "AUDIT_LOGS_CLEANED")
    )

    const deleted = tx.delete(adminLogs).where(deletable).run()
    const deletedCount = deleted.changes

    const now = new Date()

    tx.insert(adminLogCleanups)
      .values({
        adminId,
        cutoffAt,
        deletedCount,
        note: note ?? null,
        createdAt: now,
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "AUDIT_LOGS_CLEANED",
        entity: "audit_log",
        entityId: null,
        description: `${deletedCount} رکورد حسابرسی قدیمی‌تر از ${cutoffAt.toISOString()} پاک شد.`,
        metadata: JSON.stringify({
          cutoffAt: cutoffAt.toISOString(),
          deletedCount,
          note: note ?? null,
        }),
        createdAt: now,
      })
      .run()

    return { deletedCount }
  })
}
