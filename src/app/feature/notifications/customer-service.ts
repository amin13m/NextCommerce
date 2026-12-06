import {
  getNotificationsRepository,
  getRecentNotificationsRepository,
  getUnreadNotificationCountRepository,
  markAllNotificationsReadRepository,
  markNotificationReadRepository,
} from "./repository"
import type {
  NotificationListItem,
  NotificationListQuery,
  NotificationListResult,
} from "./types"

/**
 * Customer notifications are addressed to one explicit user and live in the
 * customer audience. Role-based staff notifications are never returned here,
 * even if a staff member is also a customer.
 */
function mapItem(row: {
  id: number
  type: string
  title: string
  body: string
  priority: string
  href: string | null
  entityType: string | null
  entityId: number | null
  isRead: boolean
  recipientRoleName: string | null
  createdAt: Date | null
  expiresAt: Date | null
}): NotificationListItem {
  return {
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
  }
}

export async function getCustomerNotifications(
  userId: number,
  query: NotificationListQuery
): Promise<NotificationListResult> {
  const { rows, total, unreadCount, page, pageSize } =
    await getNotificationsRepository(userId, [], query, "customer")

  return {
    items: rows.map(mapItem),
    total,
    unreadCount,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getCustomerRecentNotifications(
  userId: number,
  limit = 5
): Promise<NotificationListItem[]> {
  const rows = await getRecentNotificationsRepository(
    userId,
    [],
    limit,
    "customer"
  )

  return rows.map(mapItem)
}

export async function getCustomerUnreadNotificationCount(
  userId: number
): Promise<number> {
  return getUnreadNotificationCountRepository(userId, [], "customer")
}

export async function markCustomerNotificationRead(
  userId: number,
  notificationId: number
): Promise<boolean> {
  if (!Number.isInteger(notificationId) || notificationId <= 0) {
    return false
  }

  return markNotificationReadRepository(
    userId,
    [],
    notificationId,
    "customer"
  )
}

export async function markAllCustomerNotificationsRead(
  userId: number
): Promise<number> {
  return markAllNotificationsReadRepository(userId, [], "customer")
}
