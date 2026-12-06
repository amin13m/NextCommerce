import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  notificationReads,
  notifications,
  roles,
} from "@/db/schema"

import type {
  NotificationAudience,
  NotificationInput,
  NotificationListQuery,
  NotificationPriority,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/* ==========================================================================
   WRITE (transaction-aware)
   ========================================================================== */

/**
 * Inserts one notification inside an existing transaction. Duplicate events
 * are ignored through the unique dedupe key, so retries and concurrent
 * callbacks cannot create repeated notifications.
 */
export function insertNotificationTx(
  tx: DbTx,
  input: NotificationInput
): number | null {
  if (!input.userId && !input.roleId) return null

  const result = tx
    .insert(notifications)
    .values({
      userId: input.userId ?? null,
      roleId: input.roleId ?? null,
      audience: input.audience ?? "admin",
      type: input.type,
      title: input.title,
      body: input.body,
      priority: input.priority ?? "normal",
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      href: input.href ?? null,
      dedupeKey: input.dedupeKey ?? null,
      expiresAt: input.expiresAt ?? null,
      createdAt: new Date(),
    })
    .onConflictDoNothing()
    .run()

  return result.changes === 1 ? Number(result.lastInsertRowid) : null
}

export async function createNotificationRepository(
  input: NotificationInput
): Promise<number | null> {
  return db.transaction((tx) => insertNotificationTx(tx, input))
}

/* ==========================================================================
   VISIBILITY
   ========================================================================== */

/**
 * Ownership is enforced in SQL. Users only ever see notifications addressed to
 * them directly or to one of their currently active database roles.
 */
function visibilityConditions(
  userId: number,
  roleIds: number[],
  audience: NotificationAudience
): SQL[] {
  const recipient =
    roleIds.length > 0
      ? or(
          eq(notifications.userId, userId),
          inArray(notifications.roleId, roleIds)
        )
      : eq(notifications.userId, userId)

  return [
    recipient as SQL,
    eq(notifications.audience, audience),
    isNull(notifications.archivedAt),
    or(
      isNull(notifications.expiresAt),
      gt(notifications.expiresAt, new Date())
    ) as SQL,
  ]
}

function buildConditions(
  userId: number,
  roleIds: number[],
  query: NotificationListQuery,
  audience: NotificationAudience
): SQL[] {
  const conditions = visibilityConditions(userId, roleIds, audience)

  if (query.status === "unread") {
    conditions.push(isNull(notificationReads.id))
  } else if (query.status === "read") {
    conditions.push(sql`${notificationReads.id} IS NOT NULL`)
  }

  if (query.type && query.type !== "all") {
    conditions.push(eq(notifications.type, query.type))
  }

  if (
    query.priority &&
    query.priority !== "all" &&
    ["low", "normal", "high", "urgent"].includes(query.priority)
  ) {
    conditions.push(
      eq(notifications.priority, query.priority as NotificationPriority)
    )
  }

  return conditions
}

/* ==========================================================================
   READ
   ========================================================================== */

export async function getNotificationsRepository(
  userId: number,
  roleIds: number[],
  query: NotificationListQuery,
  audience: NotificationAudience = "admin"
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 1), 50)
  const conditions = buildConditions(userId, roleIds, query, audience)
  const where = and(...conditions)

  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      priority: notifications.priority,
      href: notifications.href,
      entityType: notifications.entityType,
      entityId: notifications.entityId,
      recipientRoleName: roles.name,
      createdAt: notifications.createdAt,
      expiresAt: notifications.expiresAt,
      readAt: notificationReads.readAt,
    })
    .from(notifications)
    .leftJoin(roles, eq(roles.id, notifications.roleId))
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(where)
    .orderBy(
      desc(notifications.createdAt),
      desc(notifications.id)
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(notifications)
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(where)

  const unreadRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(notifications)
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(
      and(
        ...visibilityConditions(userId, roleIds, audience),
        isNull(notificationReads.id)
      )
    )

  return {
    rows: rows.map((row) => ({
      ...row,
      isRead: row.readAt !== null,
    })),
    total: Number(countRows[0]?.total ?? 0),
    unreadCount: Number(unreadRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getRecentNotificationsRepository(
  userId: number,
  roleIds: number[],
  limit = 5,
  audience: NotificationAudience = "admin"
) {
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      priority: notifications.priority,
      href: notifications.href,
      entityType: notifications.entityType,
      entityId: notifications.entityId,
      recipientRoleName: roles.name,
      createdAt: notifications.createdAt,
      expiresAt: notifications.expiresAt,
      readAt: notificationReads.readAt,
    })
    .from(notifications)
    .leftJoin(roles, eq(roles.id, notifications.roleId))
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(
      and(
        ...visibilityConditions(userId, roleIds, audience),
        isNull(notificationReads.id)
      )
    )
    .orderBy(
      desc(notifications.createdAt),
      desc(notifications.id)
    )
    .limit(Math.min(Math.max(limit, 1), 20))

  return rows.map((row) => ({
    ...row,
    isRead: false,
  }))
}

export async function getUnreadNotificationCountRepository(
  userId: number,
  roleIds: number[],
  audience: NotificationAudience = "admin"
): Promise<number> {
  const rows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(notifications)
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(
      and(
        ...visibilityConditions(userId, roleIds, audience),
        isNull(notificationReads.id)
      )
    )

  return Number(rows[0]?.total ?? 0)
}

/**
 * Returns the notification id only when it is visible to this user. The
 * follow-up insert is therefore safe even for a forged id.
 */
export async function markNotificationReadRepository(
  userId: number,
  roleIds: number[],
  notificationId: number,
  audience: NotificationAudience = "admin"
): Promise<boolean> {
  const visible = await db
    .select({ id: notifications.id, userId: notifications.userId })
    .from(notifications)
    .where(
      and(
        eq(notifications.id, notificationId),
        ...visibilityConditions(userId, roleIds, audience)
      )
    )
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!visible) return false

  await db
    .insert(notificationReads)
    .values({ notificationId, userId, readAt: new Date() })
    .onConflictDoNothing()
    .run()

  if (visible.userId === userId) {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, notificationId))
      .run()
  }

  return true
}

export async function markAllNotificationsReadRepository(
  userId: number,
  roleIds: number[],
  audience: NotificationAudience = "admin"
): Promise<number> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .leftJoin(
      notificationReads,
      and(
        eq(notificationReads.notificationId, notifications.id),
        eq(notificationReads.userId, userId)
      )
    )
    .where(
      and(
        ...visibilityConditions(userId, roleIds, audience),
        isNull(notificationReads.id)
      )
    )
    .limit(500)

  if (rows.length === 0) return 0

  await db
    .insert(notificationReads)
    .values(
      rows.map((row) => ({
        notificationId: row.id,
        userId,
        readAt: new Date(),
      }))
    )
    .onConflictDoNothing()
    .run()

  return rows.length
}
