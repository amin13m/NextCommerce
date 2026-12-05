import type { SafeUser } from "@/app/feature/auth/types"

import {
  createNotificationRepository,
  getNotificationsRepository,
  getRecentNotificationsRepository,
  getUnreadNotificationCountRepository,
  markAllNotificationsReadRepository,
  markNotificationReadRepository,
} from "./repository"
import type {
  NotificationInput,
  NotificationListItem,
  NotificationListQuery,
  NotificationListResult,
} from "./types"

function roleIdsFor(user: SafeUser): number[] {
  return user.roles.map((role) => role.id)
}

export async function getNotifications(
  user: SafeUser,
  query: NotificationListQuery
): Promise<NotificationListResult> {
  const roleIds = roleIdsFor(user)
  const { rows, total, unreadCount, page, pageSize } =
    await getNotificationsRepository(user.id, roleIds, query)

  const items: NotificationListItem[] = rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    priority: row.priority as NotificationListItem["priority"],
    href: row.href,
    entityType: row.entityType,
    entityId: row.entityId,
    isRead: row.isRead,
    recipientRoleName: row.recipientRoleName,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  }))

  return {
    items,
    total,
    unreadCount,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getRecentNotifications(
  user: SafeUser,
  limit = 5
): Promise<NotificationListItem[]> {
  const rows = await getRecentNotificationsRepository(
    user.id,
    roleIdsFor(user),
    limit
  )

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    priority: row.priority as NotificationListItem["priority"],
    href: row.href,
    entityType: row.entityType,
    entityId: row.entityId,
    isRead: row.isRead,
    recipientRoleName: row.recipientRoleName,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  }))
}

export async function getUnreadNotificationCount(
  user: SafeUser
): Promise<number> {
  return getUnreadNotificationCountRepository(user.id, roleIdsFor(user))
}

export async function markNotificationRead(
  user: SafeUser,
  notificationId: number
): Promise<boolean> {
  if (!Number.isInteger(notificationId) || notificationId <= 0) {
    return false
  }

  return markNotificationReadRepository(
    user.id,
    roleIdsFor(user),
    notificationId
  )
}

export async function markAllNotificationsRead(
  user: SafeUser
): Promise<number> {
  return markAllNotificationsReadRepository(user.id, roleIdsFor(user))
}

/**
 * Generic notification writer used by business event integrations. Recipient
 * ownership is fixed at creation time and cannot be altered later.
 */
export async function createNotification(
  input: NotificationInput
): Promise<number | null> {
  return createNotificationRepository(input)
}
