import {
  and,
  asc,
  desc,
  eq,
  inArray,
  like,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { db } from "@/db"
import {
  roles,
  staffProfiles,
  taskHistory,
  tasks,
  users,
} from "@/db/schema"

import {
  OPEN_TASK_STATUSES,
  TASK_TRANSITIONS,
  type TaskCreationInput,
  type TaskListQuery,
  type TaskPriority,
  type TaskStatus,
} from "./types"
import { insertNotificationTx } from "@/app/feature/notifications/repository"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const assignedUser = alias(users, "assigned_user")
const createdUser = alias(users, "created_user")
const completedUser = alias(users, "completed_user")
const cancelledUser = alias(users, "cancelled_user")
const historyActor = alias(users, "history_actor")
const historyFromUser = alias(users, "history_from_user")
const historyToUser = alias(users, "history_to_user")
const historyFromRole = alias(roles, "history_from_role")
const historyToRole = alias(roles, "history_to_role")

/* ==========================================================================
   WRITE
   ========================================================================== */

export function insertTaskTx(
  tx: DbTx,
  input: TaskCreationInput
): number | null {
  const now = new Date()

  const result = tx
    .insert(tasks)
    .values({
      type: input.type ?? "custom",
      title: input.title,
      description: input.description ?? null,
      status: "pending",
      priority: input.priority ?? "normal",
      assignedUserId: input.assignedUserId ?? null,
      assignedRoleId: input.assignedRoleId ?? null,
      relatedType: input.relatedType ?? null,
      relatedId: input.relatedId ?? null,
      dueDate: input.dueDate ?? null,
      notes: input.notes ?? null,
      dedupeKey: input.dedupeKey ?? null,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run()

  if (result.changes !== 1) {
    return null
  }

  const taskId = Number(result.lastInsertRowid)

  tx.insert(taskHistory)
    .values({
      taskId,
      eventType: "created",
      toStatus: "pending",
      toUserId: input.assignedUserId ?? null,
      toRoleId: input.assignedRoleId ?? null,
      actorId: input.createdBy ?? null,
      note: input.notes ?? null,
      metadata: JSON.stringify({
        type: input.type ?? "custom",
        priority: input.priority ?? "normal",
        relatedType: input.relatedType ?? null,
        relatedId: input.relatedId ?? null,
      }),
      createdAt: now,
    })
    .run()

  return taskId
}

export async function createTaskRepository(
  input: TaskCreationInput
): Promise<number | null> {
  return db.transaction((tx) => insertTaskTx(tx, input))
}

export type TaskStatusUpdateResult =
  | { success: true; message: string; taskId: number }
  | { success: false; message: string }

export function updateTaskStatusRepository(
  taskId: number,
  toStatus: TaskStatus,
  actorId: number,
  note?: string | null
): TaskStatusUpdateResult {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: tasks.id,
        status: tasks.status,
        assignedUserId: tasks.assignedUserId,
        assignedRoleId: tasks.assignedRoleId,
      })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .get()

    if (!current) {
      return { success: false as const, message: "وظیفه پیدا نشد." }
    }

    const fromStatus = current.status as TaskStatus

    if (fromStatus === toStatus) {
      return {
        success: false as const,
        message: "وظیفه در همین وضعیت قرار دارد.",
      }
    }

    if (!TASK_TRANSITIONS[fromStatus].includes(toStatus)) {
      return {
        success: false as const,
        message: "تغییر وضعیت درخواستی برای این وظیفه مجاز نیست.",
      }
    }

    const now = new Date()

    const updated = tx
      .update(tasks)
      .set({
        status: toStatus,
        notes: note?.trim() ? note.trim().slice(0, 2000) : undefined,
        completedAt: toStatus === "completed" ? now : null,
        completedBy: toStatus === "completed" ? actorId : null,
        cancelledAt: toStatus === "cancelled" ? now : null,
        cancelledBy: toStatus === "cancelled" ? actorId : null,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, taskId), eq(tasks.status, fromStatus)))
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "وظیفه هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType:
          toStatus === "completed"
            ? "completed"
            : toStatus === "cancelled"
              ? "cancelled"
              : "status_changed",
        fromStatus,
        toStatus,
        actorId,
        note: note?.trim() ? note.trim().slice(0, 2000) : null,
        createdAt: now,
      })
      .run()

    return {
      success: true as const,
      message: "وضعیت وظیفه به‌روزرسانی شد.",
      taskId,
    }
  })
}

export function assignTaskRepository(
  taskId: number,
  next: {
    assignedUserId: number | null
    assignedRoleId: number | null
  },
  actorId: number,
  note?: string | null
) {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: tasks.id,
        title: tasks.title,
        assignedUserId: tasks.assignedUserId,
        assignedRoleId: tasks.assignedRoleId,
      })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .get()

    if (!current) {
      return { success: false as const, message: "وظیفه پیدا نشد." }
    }

    const now = new Date()

    tx.update(tasks)
      .set({
        assignedUserId: next.assignedUserId,
        assignedRoleId: next.assignedRoleId,
        updatedAt: now,
      })
      .where(eq(tasks.id, taskId))
      .run()

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType: "reassigned",
        fromUserId: current.assignedUserId ?? null,
        toUserId: next.assignedUserId,
        fromRoleId: current.assignedRoleId ?? null,
        toRoleId: next.assignedRoleId,
        actorId,
        note: note?.trim() ? note.trim().slice(0, 2000) : null,
        createdAt: now,
      })
      .run()

    /*
     * The notification is addressed to the new assignee only. A role address
     * fans out through notification_reads without duplicating the row.
     */
    if (next.assignedUserId || next.assignedRoleId) {
      insertNotificationTx(tx, {
        userId: next.assignedUserId ?? null,
        roleId: next.assignedRoleId ?? null,
        type: "task.assigned",
        title: "وظیفه جدید به شما تخصیص یافت",
        body: current.title,
        priority: "normal",
        entityType: "task",
        entityId: taskId,
        href: `/admin/tasks/${taskId}`,
      })
    }

    return { success: true as const, message: "مسئول وظیفه تغییر کرد." }
  })
}

export function addTaskNoteRepository(
  taskId: number,
  note: string,
  actorId: number
) {
  return db.transaction((tx) => {
    const current = tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .get()

    if (!current) {
      return { success: false as const, message: "وظیفه پیدا نشد." }
    }

    const clean = note.trim().slice(0, 2000)

    if (!clean) {
      return { success: false as const, message: "متن یادداشت خالی است." }
    }

    const now = new Date()

    tx.update(tasks)
      .set({ notes: clean, updatedAt: now })
      .where(eq(tasks.id, taskId))
      .run()

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType: "note_added",
        actorId,
        note: clean,
        createdAt: now,
      })
      .run()

    return { success: true as const, message: "یادداشت ثبت شد." }
  })
}

/**
 * Cancels every open task linked to an entity. Used when an order is
 * cancelled so stale fulfillment/courier work cannot remain actionable.
 */
export function closeOpenTasksForEntityTx(
  tx: DbTx,
  relatedType: string,
  relatedId: number,
  actorId: number | null,
  note: string,
  excludeTypes: string[] = []
): number {
  const conditions: SQL[] = [
    eq(tasks.relatedType, relatedType),
    eq(tasks.relatedId, relatedId),
    inArray(tasks.status, OPEN_TASK_STATUSES),
  ]

  if (excludeTypes.length > 0) {
    conditions.push(notInArray(tasks.type, excludeTypes))
  }

  const open = tx
    .select({
      id: tasks.id,
      status: tasks.status,
    })
    .from(tasks)
    .where(and(...conditions))
    .all()

  if (open.length === 0) return 0

  const now = new Date()

  for (const task of open) {
    tx.update(tasks)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancelledBy: actorId,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, task.id), eq(tasks.status, task.status)))
      .run()

    tx.insert(taskHistory)
      .values({
        taskId: task.id,
        eventType: "cancelled",
        fromStatus: task.status,
        toStatus: "cancelled",
        actorId,
        note,
        createdAt: now,
      })
      .run()
  }

  return open.length
}

/* ==========================================================================
   VISIBILITY / READ
   ========================================================================== */

function visibilityConditions(
  userId: number,
  roleIds: number[],
  canManageAll: boolean
): SQL[] {
  if (canManageAll) return []

  const assigned =
    roleIds.length > 0
      ? or(
          eq(tasks.assignedUserId, userId),
          inArray(tasks.assignedRoleId, roleIds)
        )
      : eq(tasks.assignedUserId, userId)

  return [assigned as SQL]
}

function buildConditions(
  userId: number,
  roleIds: number[],
  canManageAll: boolean,
  query: TaskListQuery
): SQL[] {
  const conditions = visibilityConditions(userId, roleIds, canManageAll)

  if (query.status === "open") {
    conditions.push(inArray(tasks.status, OPEN_TASK_STATUSES))
  } else if (query.status && query.status !== "all") {
    conditions.push(eq(tasks.status, query.status))
  }

  if (query.type && query.type !== "all") {
    conditions.push(eq(tasks.type, query.type))
  }

  if (
    query.priority &&
    query.priority !== "all" &&
    ["low", "normal", "high", "urgent"].includes(query.priority)
  ) {
    conditions.push(eq(tasks.priority, query.priority as TaskPriority))
  }

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(tasks.title, term),
        like(tasks.description, term),
        like(tasks.notes, term)
      ) as SQL
    )
  }

  return conditions
}

const taskListSelect = {
  id: tasks.id,
  type: tasks.type,
  title: tasks.title,
  description: tasks.description,
  status: tasks.status,
  priority: tasks.priority,
  assignedUserId: tasks.assignedUserId,
  assignedUserName: assignedUser.name,
  assignedRoleId: tasks.assignedRoleId,
  assignedRoleName: roles.name,
  relatedType: tasks.relatedType,
  relatedId: tasks.relatedId,
  dueDate: tasks.dueDate,
  notes: tasks.notes,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
  completedAt: tasks.completedAt,
  cancelledAt: tasks.cancelledAt,
}

const priorityOrder = sql`CASE ${tasks.priority} WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END`

export async function getTasksRepository(
  userId: number,
  roleIds: number[],
  canManageAll: boolean,
  query: TaskListQuery
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 1), 50)
  const conditions = buildConditions(userId, roleIds, canManageAll, query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select(taskListSelect)
    .from(tasks)
    .leftJoin(assignedUser, eq(assignedUser.id, tasks.assignedUserId))
    .leftJoin(roles, eq(roles.id, tasks.assignedRoleId))
    .where(where)
    .orderBy(
      asc(tasks.status),
      priorityOrder,
      asc(tasks.dueDate),
      desc(tasks.createdAt),
      desc(tasks.id)
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(tasks)
    .where(where)

  const openConditions = visibilityConditions(
    userId,
    roleIds,
    canManageAll
  )
  openConditions.push(inArray(tasks.status, OPEN_TASK_STATUSES))

  const openRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(tasks)
    .where(and(...openConditions))

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    openCount: Number(openRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

export async function getTaskCountsRepository(
  userId: number,
  roleIds: number[],
  canManageAll: boolean
) {
  const now = new Date()
  const visibility = visibilityConditions(userId, roleIds, canManageAll)

  const rows = await db
    .select({
      status: tasks.status,
      count: sql<number>`COUNT(*)`,
      overdue: sql<number>`COALESCE(SUM(CASE WHEN ${tasks.dueDate} IS NOT NULL AND ${tasks.dueDate} < ${Math.floor(
        now.getTime() / 1000
      )} AND ${tasks.status} IN ('pending','in_progress','waiting') THEN 1 ELSE 0 END), 0)`,
    })
    .from(tasks)
    .where(visibility.length > 0 ? and(...visibility) : undefined)
    .groupBy(tasks.status)

  return rows.map((row) => ({
    status: row.status as TaskStatus,
    count: Number(row.count ?? 0),
    overdue: Number(row.overdue ?? 0),
  }))
}

export async function getTaskDetailRepository(
  taskId: number
) {
  const rows = await db
    .select({
      ...taskListSelect,
      createdByName: createdUser.name,
      completedByName: completedUser.name,
      cancelledByName: cancelledUser.name,
    })
    .from(tasks)
    .leftJoin(assignedUser, eq(assignedUser.id, tasks.assignedUserId))
    .leftJoin(roles, eq(roles.id, tasks.assignedRoleId))
    .leftJoin(createdUser, eq(createdUser.id, tasks.createdBy))
    .leftJoin(completedUser, eq(completedUser.id, tasks.completedBy))
    .leftJoin(cancelledUser, eq(cancelledUser.id, tasks.cancelledBy))
    .where(eq(tasks.id, taskId))
    .limit(1)

  const task = rows[0]
  if (!task) return null

  const history = await db
    .select({
      id: taskHistory.id,
      eventType: taskHistory.eventType,
      fromStatus: taskHistory.fromStatus,
      toStatus: taskHistory.toStatus,
      fromUserName: historyFromUser.name,
      toUserName: historyToUser.name,
      fromRoleName: historyFromRole.name,
      toRoleName: historyToRole.name,
      actorName: historyActor.name,
      note: taskHistory.note,
      createdAt: taskHistory.createdAt,
    })
    .from(taskHistory)
    .leftJoin(historyActor, eq(historyActor.id, taskHistory.actorId))
    .leftJoin(historyFromUser, eq(historyFromUser.id, taskHistory.fromUserId))
    .leftJoin(historyToUser, eq(historyToUser.id, taskHistory.toUserId))
    .leftJoin(historyFromRole, eq(historyFromRole.id, taskHistory.fromRoleId))
    .leftJoin(historyToRole, eq(historyToRole.id, taskHistory.toRoleId))
    .where(eq(taskHistory.taskId, taskId))
    .orderBy(desc(taskHistory.createdAt), desc(taskHistory.id))

  return { task, history }
}

export async function getOpenTasksForRolesRepository(
  roleIds: number[],
  limit = 5
) {
  if (roleIds.length === 0) return []

  return db
    .select(taskListSelect)
    .from(tasks)
    .leftJoin(assignedUser, eq(assignedUser.id, tasks.assignedUserId))
    .leftJoin(roles, eq(roles.id, tasks.assignedRoleId))
    .where(
      and(
        inArray(tasks.assignedRoleId, roleIds),
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
    .orderBy(
      priorityOrder,
      asc(tasks.dueDate),
      desc(tasks.createdAt)
    )
    .limit(limit)
}

export async function getOpenTasksForActorRepository(
  userId: number,
  roleIds: number[],
  limit = 5
) {
  const assigned =
    roleIds.length > 0
      ? or(
          eq(tasks.assignedUserId, userId),
          inArray(tasks.assignedRoleId, roleIds)
        )
      : eq(tasks.assignedUserId, userId)

  return db
    .select(taskListSelect)
    .from(tasks)
    .leftJoin(assignedUser, eq(assignedUser.id, tasks.assignedUserId))
    .leftJoin(roles, eq(roles.id, tasks.assignedRoleId))
    .where(
      and(
        assigned as SQL,
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
    .orderBy(
      priorityOrder,
      asc(tasks.dueDate),
      desc(tasks.createdAt)
    )
    .limit(limit)
}

export async function getRoleIdsByKeysRepository(
  keys: string[]
): Promise<number[]> {
  if (keys.length === 0) return []

  const rows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(inArray(roles.key, keys), sql`${roles.deletedAt} IS NULL`))

  return rows.map((row) => row.id)
}

export async function getAssignableStaffRepository() {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(
      and(
        eq(staffProfiles.isActive, true),
        eq(users.isActive, true),
        sql`EXISTS (
          SELECT 1 FROM user_roles ur
          WHERE ur.user_id = "users"."id" AND ur.is_active = 1
        )`
      )
    )
    .orderBy(asc(users.name), asc(users.id))
}

export async function getAssignableRolesRepository() {
  return db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
    })
    .from(roles)
    .where(sql`${roles.deletedAt} IS NULL`)
    .orderBy(asc(roles.name), asc(roles.id))
}

export async function isActiveStaffUserRepository(
  userId: number
): Promise<boolean> {
  const row = await db
    .select({ id: staffProfiles.userId })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(
      and(
        eq(staffProfiles.userId, userId),
        eq(staffProfiles.isActive, true),
        eq(users.isActive, true)
      )
    )
    .limit(1)

  return Boolean(row[0])
}

export async function roleExistsRepository(roleId: number): Promise<boolean> {
  const row = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.id, roleId), sql`${roles.deletedAt} IS NULL`))
    .limit(1)

  return Boolean(row[0])
}

export async function getVisibleTaskRepository(
  taskId: number
) {
  const rows = await db
    .select({
      id: tasks.id,
      status: tasks.status,
      assignedUserId: tasks.assignedUserId,
      assignedRoleId: tasks.assignedRoleId,
    })
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1)

  return rows[0] ?? null
}

export async function getTaskTypeCountsRepository(
  userId: number,
  roleIds: number[],
  canManageAll: boolean
) {
  const conditions = visibilityConditions(userId, roleIds, canManageAll)
  conditions.push(inArray(tasks.status, OPEN_TASK_STATUSES))

  return db
    .select({
      type: tasks.type,
      count: sql<number>`COUNT(*)`,
    })
    .from(tasks)
    .where(and(...conditions))
    .groupBy(tasks.type)
}
