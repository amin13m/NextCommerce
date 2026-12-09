import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  like,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { db } from "@/db"
import {
  permissions,
  rolePermissions,
  roles,
  staffProfiles,
  taskHistory,
  tasks,
  userRoles,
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

export type TaskStatusUpdateOptions = {
  expectedAssignedUserId?: number | null
  expectedAssignedRoleId?: number | null
  metadata?: Record<string, unknown>
  source?: "manual" | "automatic"
}

function assignmentCondition(
  assignedUserId: number | null,
  assignedRoleId: number | null
) {
  return and(
    assignedUserId === null
      ? isNull(tasks.assignedUserId)
      : eq(tasks.assignedUserId, assignedUserId),
    assignedRoleId === null
      ? isNull(tasks.assignedRoleId)
      : eq(tasks.assignedRoleId, assignedRoleId)
  )
}

function cleanNote(note?: string | null) {
  return note?.trim() ? note.trim().slice(0, 2000) : null
}

export function updateTaskStatusRepository(
  taskId: number,
  toStatus: TaskStatus,
  actorId: number,
  note?: string | null,
  options: TaskStatusUpdateOptions = {}
): TaskStatusUpdateResult {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: tasks.id,
        status: tasks.status,
        assignedUserId: tasks.assignedUserId,
        assignedRoleId: tasks.assignedRoleId,
        completedAt: tasks.completedAt,
        completedBy: tasks.completedBy,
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
    const expectedUserId =
      options.expectedAssignedUserId === undefined
        ? current.assignedUserId
        : options.expectedAssignedUserId
    const expectedRoleId =
      options.expectedAssignedRoleId === undefined
        ? current.assignedRoleId
        : options.expectedAssignedRoleId

    const updated = tx
      .update(tasks)
      .set({
        status: toStatus,
        /*
         * The reason for a status change belongs to task_history. Writing it
         * into `tasks.notes` would destroy notes an operator already recorded.
         */
        completedAt: toStatus === "completed" ? now : null,
        completedBy: toStatus === "completed" ? actorId : null,
        cancelledAt: toStatus === "cancelled" ? now : null,
        cancelledBy: toStatus === "cancelled" ? actorId : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(tasks.id, taskId),
          eq(tasks.status, fromStatus),
          assignmentCondition(expectedUserId, expectedRoleId)
        )
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "وظیفه هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    const metadata: Record<string, unknown> = {
      source: options.source ?? "manual",
      ...options.metadata,
    }

    if (fromStatus === "completed") {
      metadata.previousCompletedAt = current.completedAt
        ? current.completedAt.toISOString()
        : null
      metadata.previousCompletedBy = current.completedBy
    }

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType:
          toStatus === "completed"
            ? "completed"
            : toStatus === "cancelled"
              ? "cancelled"
              : fromStatus === "completed"
                ? "reopened"
                : toStatus === "in_progress"
                  ? "started"
                  : "status_changed",
        fromStatus,
        toStatus,
        actorId,
        note: cleanNote(note),
        metadata: JSON.stringify(metadata),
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

/**
 * Atomically claims (or starts) a task for one user. The eligibility checks are
 * repeated inside the transaction so a stale service-level decision can never
 * overwrite a concurrent assignment.
 */
export function startTaskRepository(
  taskId: number,
  actorId: number,
  options: { canTakeOver: boolean; note?: string | null }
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

    if (["completed", "cancelled"].includes(fromStatus)) {
      return {
        success: false as const,
        message: "وظیفه بسته‌شده قابل شروع نیست.",
      }
    }

    if (current.assignedUserId && current.assignedUserId !== actorId) {
      if (!options.canTakeOver) {
        return {
          success: false as const,
          message: "این وظیفه به کاربر دیگری تخصیص یافته است.",
        }
      }
    }

    if (
      current.assignedRoleId &&
      (current.assignedUserId === null || current.assignedUserId === actorId)
    ) {
      const membership = tx
        .select({ id: userRoles.id })
        .from(userRoles)
        .where(
          and(
            eq(userRoles.userId, actorId),
            eq(userRoles.roleId, current.assignedRoleId),
            eq(userRoles.isActive, true)
          )
        )
        .get()

      if (!membership && !options.canTakeOver) {
        return {
          success: false as const,
          message: "این وظیفه به نقش شما تخصیص داده نشده است.",
        }
      }
    }

    const now = new Date()

    const updated = tx
      .update(tasks)
      .set({
        assignedUserId: actorId,
        status: "in_progress",
        updatedAt: now,
      })
      .where(
        and(
          eq(tasks.id, taskId),
          eq(tasks.status, fromStatus),
          assignmentCondition(
            current.assignedUserId ?? null,
            current.assignedRoleId ?? null
          )
        )
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "وظیفه هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    if (current.assignedUserId !== actorId) {
      tx.insert(taskHistory)
        .values({
          taskId,
          eventType: "claimed",
          fromStatus,
          toStatus: "in_progress",
          fromUserId: current.assignedUserId ?? null,
          toUserId: actorId,
          fromRoleId: current.assignedRoleId ?? null,
          toRoleId: current.assignedRoleId ?? null,
          actorId,
          note: cleanNote(options.note) ?? "وظیفه توسط کاربر بر عهده گرفته شد.",
          metadata: JSON.stringify({
            source: "manual",
            previousAssignedUserId: current.assignedUserId ?? null,
            preservedRoleId: current.assignedRoleId ?? null,
          }),
          createdAt: now,
        })
        .run()
    }

    if (fromStatus !== "in_progress") {
      tx.insert(taskHistory)
        .values({
          taskId,
          eventType: "started",
          fromStatus,
          toStatus: "in_progress",
          actorId,
          note: cleanNote(options.note),
          metadata: JSON.stringify({ source: "manual" }),
          createdAt: now,
        })
        .run()
    }

    return {
      success: true as const,
      message: "وظیفه شروع شد و مسئولیت آن به شما سپرده شد.",
      taskId,
    }
  })
}

export function releaseTaskRepository(
  taskId: number,
  actorId: number,
  note?: string | null,
  options: { canReleaseOther?: boolean } = {}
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

    if (current.assignedUserId === null) {
      return {
        success: false as const,
        message: "این وظیفه در حال حاضر مسئول مشخصی ندارد.",
      }
    }

    if (current.assignedUserId !== actorId && !options.canReleaseOther) {
      return {
        success: false as const,
        message: "تنها مسئول فعلی وظیفه می‌تواند مسئولیت خود را لغو کند.",
      }
    }

    if (["completed", "cancelled"].includes(current.status)) {
      return {
        success: false as const,
        message: "وظیفه بسته‌شده قابل واگذاری نیست.",
      }
    }

    const now = new Date()
    const nextStatus = current.status === "in_progress" ? "pending" : current.status
    const releasedUserId = current.assignedUserId

    const updated = tx
      .update(tasks)
      .set({
        assignedUserId: null,
        status: nextStatus,
        updatedAt: now,
      })
      .where(
        and(
          eq(tasks.id, taskId),
          eq(tasks.status, current.status),
          eq(tasks.assignedUserId, releasedUserId)
        )
      )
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
        eventType: "released",
        fromStatus: current.status,
        toStatus: nextStatus,
        fromUserId: releasedUserId,
        toUserId: null,
        fromRoleId: current.assignedRoleId ?? null,
        toRoleId: current.assignedRoleId ?? null,
        actorId,
        note: cleanNote(note) ?? "مسئولیت وظیفه برداشته شد.",
        metadata: JSON.stringify({
          source: "manual",
          releasedUserId,
          preservedRoleId: current.assignedRoleId ?? null,
          releasedByOther: releasedUserId !== actorId,
        }),
        createdAt: now,
      })
      .run()

    return {
      success: true as const,
      message:
        releasedUserId === actorId
          ? "مسئولیت شما از این وظیفه برداشته شد."
          : "مسئول وظیفه برداشته شد.",
      taskId,
    }
  })
}

export function reassignTaskRepository(
  taskId: number,
  next: {
    assignedUserId: number | null
    assignedRoleId: number | null
  },
  actorId: number,
  options: {
    note?: string | null
    expectedAssignedUserId?: number | null
    expectedAssignedRoleId?: number | null
    metadata?: Record<string, unknown>
    /**
     * Authorization flags are evaluated again inside the transaction so a
     * stale service-level decision can never write an illegal assignment.
     */
    permissions?: {
      canAssign: boolean
      canReassign: boolean
      canUnassign: boolean
      canManageAll: boolean
    }
  } = {}
): TaskStatusUpdateResult {
  return db.transaction((tx) => {
    const current = tx
      .select({
        id: tasks.id,
        title: tasks.title,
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

    if (["completed", "cancelled"].includes(current.status)) {
      return {
        success: false as const,
        message: "وظیفه بسته‌شده قابل تخصیص مجدد نیست.",
      }
    }

    const hadAssignment =
      current.assignedUserId !== null || current.assignedRoleId !== null
    const hasAssignment =
      next.assignedUserId !== null || next.assignedRoleId !== null

    if (options.permissions) {
      const perms = options.permissions

      if (hadAssignment && !hasAssignment) {
        if (!perms.canUnassign && !perms.canManageAll) {
          return {
            success: false as const,
            message:
              "برای برداشتن مسئول وظیفه دسترسی برداشتن مسئولیت لازم است.",
          }
        }
      } else if (hadAssignment) {
        if (!perms.canReassign && !perms.canManageAll) {
          return {
            success: false as const,
            message: "برای تغییر مسئول وظیفه دسترسی تغییر مسئول لازم است.",
          }
        }
      } else if (!perms.canAssign && !perms.canManageAll) {
        return {
          success: false as const,
          message: "برای تخصیص وظیفه دسترسی تخصیص وظایف لازم است.",
        }
      }

      if (
        current.assignedUserId !== null &&
        current.assignedUserId !== actorId &&
        !perms.canManageAll &&
        isProtectedAssigneeTx(tx, current.assignedUserId)
      ) {
        return {
          success: false as const,
          message:
            "این وظیفه در اختیار یک مدیر است و تغییر آن فقط با مجوز مدیریت همه وظایف امکان‌پذیر است.",
        }
      }

      if (
        perms.canManageAll &&
        current.assignedUserId !== null &&
        current.assignedUserId !== actorId &&
        isProtectedAssigneeTx(tx, current.assignedUserId) &&
        !cleanNote(options.note)
      ) {
        return {
          success: false as const,
          message: "برای تغییر وظیفه تحت مسئولیت مدیر، ثبت دلیل الزامی است.",
        }
      }
    }

    const expectedUserId =
      options.expectedAssignedUserId === undefined
        ? current.assignedUserId ?? null
        : options.expectedAssignedUserId
    const expectedRoleId =
      options.expectedAssignedRoleId === undefined
        ? current.assignedRoleId ?? null
        : options.expectedAssignedRoleId

    const now = new Date()

    const updated = tx
      .update(tasks)
      .set({
        assignedUserId: next.assignedUserId,
        assignedRoleId: next.assignedRoleId,
        updatedAt: now,
      })
      .where(
        and(
          eq(tasks.id, taskId),
          eq(tasks.status, current.status),
          assignmentCondition(expectedUserId, expectedRoleId)
        )
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "مسئول وظیفه هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType: "reassigned",
        fromStatus: current.status,
        toStatus: current.status,
        fromUserId: current.assignedUserId ?? null,
        toUserId: next.assignedUserId,
        fromRoleId: current.assignedRoleId ?? null,
        toRoleId: next.assignedRoleId,
        actorId,
        note: cleanNote(options.note),
        metadata: JSON.stringify({
          source: "manual",
          ...options.metadata,
        }),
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
        dedupeKey: `task:${taskId}:assigned:${
          next.assignedUserId ?? `role-${next.assignedRoleId}`
        }`,
      })
    }

    return { success: true as const, message: "مسئول وظیفه تغییر کرد.", taskId }
  })
}

export function getLastAssignerRepository(taskId: number): number | null {
  const row = db
    .select({ actorId: taskHistory.actorId })
    .from(taskHistory)
    .where(
      and(
        eq(taskHistory.taskId, taskId),
        inArray(taskHistory.eventType, ["created", "reassigned", "claimed"])
      )
    )
    .orderBy(desc(taskHistory.id))
    .limit(1)
    .get()

  return row?.actorId ?? null
}

export async function isProtectedAssigneeRepository(
  userId: number
): Promise<boolean> {
  const row = await db
    .select({ id: userRoles.id })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.isActive, true),
        sql`${roles.deletedAt} IS NULL`,
        or(
          eq(roles.isSuperAdmin, true),
          inArray(permissions.key, ["tasks.manage_all", "tasks.reassign"])
        )
      )
    )
    .limit(1)

  return Boolean(row[0])
}

function isProtectedAssigneeTx(tx: DbTx, userId: number): boolean {
  const row = tx
    .select({ id: userRoles.id })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(
      and(
        eq(userRoles.userId, userId),
        eq(userRoles.isActive, true),
        sql`${roles.deletedAt} IS NULL`,
        or(
          eq(roles.isSuperAdmin, true),
          inArray(permissions.key, ["tasks.manage_all", "tasks.reassign"])
        )
      )
    )
    .limit(1)
    .get()

  return Boolean(row)
}

export function addTaskNoteRepository(
  taskId: number,
  note: string,
  actorId: number
) {
  return db.transaction((tx) => {
    const current = tx
      .select({ id: tasks.id, notes: tasks.notes })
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

    /*
     * Notes accumulate: a new note must never replace the previous one. The
     * full audit trail (who wrote what and when) stays in task_history.
     */
    const previous = current.notes?.trim() ?? ""
    const merged = previous ? `${previous}\n${clean}` : clean

    tx.update(tasks)
      .set({ notes: merged, updatedAt: now })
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

/* ==========================================================================
   PENDING COMPLETION (business operation committed, task not closed)
   --------------------------------------------------------------------------
   A business operation and the task that represents it are committed by two
   separate transactions. When the operation succeeded but closing the task
   failed (concurrent change, cancelled task, transient database error), the
   attempt is recorded here so a retry can finish the bookkeeping without
   repeating the business side effect.
   ========================================================================== */

export type PendingTaskCompletion = {
  rule: string
  entityType: string
  entityId: number
  operation: string
  note: string
}

function parseTaskMetadata(
  value: string | null
): Record<string, unknown> | null {
  if (!value) return null

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/**
 * Records that the operation committed but the task could not be completed.
 * Only written for tasks that are still open, so it can never resurrect a
 * cancelled or completed task.
 */
export function recordTaskCompletionPendingRepository(
  taskId: number,
  actorId: number,
  input: PendingTaskCompletion
) {
  return db.transaction((tx) => {
    const current = tx
      .select({ id: tasks.id, status: tasks.status })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .get()

    if (!current) {
      return { success: false as const, message: "وظیفه پیدا نشد." }
    }

    if (["completed", "cancelled"].includes(current.status)) {
      return { success: false as const, message: "وظیفه بسته شده است." }
    }

    /* An identical marker for the same operation is already replayable. */
    const existing = getPendingTaskCompletionRepository(
      taskId,
      input.operation
    )

    if (existing) return { success: true as const, message: "قبلاً ثبت شده است." }

    tx.insert(taskHistory)
      .values({
        taskId,
        eventType: "completion_pending",
        fromStatus: current.status,
        toStatus: current.status,
        actorId,
        note: cleanNote(input.note),
        metadata: JSON.stringify({
          source: "manual",
          rule: input.rule,
          entityType: input.entityType,
          entityId: input.entityId,
          operation: input.operation,
          reason: input.note,
        }),
        createdAt: new Date(),
      })
      .run()

    return { success: true as const, message: "تکمیل وظیفه در انتظار بازیابی ثبت شد." }
  })
}

/**
 * Returns the pending completion for a task and operation, unless the task has
 * been completed or cancelled since. `null` means a retry must run the business
 * operation itself.
 */
export function getPendingTaskCompletionRepository(
  taskId: number,
  operation: string
): PendingTaskCompletion | null {
  const candidates = db
    .select({ id: taskHistory.id, metadata: taskHistory.metadata })
    .from(taskHistory)
    .where(
      and(
        eq(taskHistory.taskId, taskId),
        eq(taskHistory.eventType, "completion_pending")
      )
    )
    .orderBy(desc(taskHistory.id))
    .limit(10)
    .all()

  for (const candidate of candidates) {
    const metadata = parseTaskMetadata(candidate.metadata)

    if (metadata?.operation !== operation) continue

    const resolved = db
      .select({ id: taskHistory.id })
      .from(taskHistory)
      .where(
        and(
          eq(taskHistory.taskId, taskId),
          gt(taskHistory.id, candidate.id),
          inArray(taskHistory.eventType, ["completed", "cancelled"])
        )
      )
      .limit(1)
      .get()

    if (resolved) return null

    return {
      rule:
        typeof metadata.rule === "string"
          ? metadata.rule
          : "business.operation_succeeded",
      entityType:
        typeof metadata.entityType === "string" ? metadata.entityType : "task",
      entityId:
        typeof metadata.entityId === "number" ? metadata.entityId : taskId,
      operation,
      note: typeof metadata.reason === "string" ? metadata.reason : "",
    }
  }

  return null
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
  excludeTypes: string[] = [],
  metadata: Record<string, unknown> = {}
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
        metadata: JSON.stringify({
          source: "automatic",
          rule: "entity.closed",
          reason: note,
          entityType: relatedType,
          entityId: relatedId,
          ...metadata,
        }),
        createdAt: now,
      })
      .run()
  }

  return open.length
}

/**
 * Moves an existing open task with a dedupe key to a specific user. Business
 * handlers use this instead of trying to insert a duplicate task, which the
 * unique open-dedupe index silently ignores.
 */
export function syncTaskAssignmentByDedupeKeyTx(
  tx: DbTx,
  dedupeKey: string,
  assignedUserId: number,
  actorId: number | null,
  metadata: Record<string, unknown> = {}
): number | null {
  const current = tx
    .select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      assignedUserId: tasks.assignedUserId,
      assignedRoleId: tasks.assignedRoleId,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.dedupeKey, dedupeKey),
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
    .get()

  if (!current) return null
  if (current.assignedUserId === assignedUserId) return current.id

  const now = new Date()

  const updated = tx
    .update(tasks)
    .set({ assignedUserId, updatedAt: now })
    .where(
      and(
        eq(tasks.id, current.id),
        eq(tasks.status, current.status),
        assignmentCondition(
          current.assignedUserId ?? null,
          current.assignedRoleId ?? null
        )
      )
    )
    .run()

  if (updated.changes !== 1) return current.id

  tx.insert(taskHistory)
    .values({
      taskId: current.id,
      eventType: "reassigned",
      fromStatus: current.status,
      toStatus: current.status,
      fromUserId: current.assignedUserId ?? null,
      toUserId: assignedUserId,
      fromRoleId: current.assignedRoleId ?? null,
      toRoleId: current.assignedRoleId ?? null,
      actorId,
      note: "وظیفه به‌صورت خودکار به مسئول عملیات تخصیص یافت.",
      metadata: JSON.stringify({
        source: "automatic",
        ...metadata,
      }),
      createdAt: now,
    })
    .run()

  insertNotificationTx(tx, {
    userId: assignedUserId,
    roleId: null,
    type: "task.assigned",
    title: "وظیفه جدید به شما تخصیص یافت",
    body: current.title,
    priority: "normal",
    entityType: "task",
    entityId: current.id,
    href: `/admin/tasks/${current.id}`,
    dedupeKey: `task:${current.id}:assigned:${assignedUserId}`,
  })

  return current.id
}

export function closeTasksByDedupeKeyTx(
  tx: DbTx,
  dedupeKey: string,
  actorId: number | null,
  note: string,
  metadata: Record<string, unknown> = {}
): number {
  const open = tx
    .select({ id: tasks.id, status: tasks.status })
    .from(tasks)
    .where(
      and(
        eq(tasks.dedupeKey, dedupeKey),
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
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
        metadata: JSON.stringify({
          source: "automatic",
          rule: "entity.inactive",
          reason: note,
          ...metadata,
        }),
        createdAt: now,
      })
      .run()
  }

  return open.length
}

export function closeOpenTasksForRelatedEntityTx(
  tx: DbTx,
  relatedType: string,
  relatedId: number,
  actorId: number | null,
  note: string,
  metadata: Record<string, unknown> = {}
): number {
  return closeOpenTasksForEntityTx(
    tx,
    relatedType,
    relatedId,
    actorId,
    note,
    [],
    metadata
  )
}

/* ==========================================================================
   VISIBILITY / READ
   ========================================================================== */

/**
 * SQL mirror of `canSeeTask` (service). Both must stay identical: a task the
 * list hides but the detail page authorizes (or the other way round) is a
 * visibility bug. Unassigned work is included only for actors allowed to pick
 * it up, and ownership/role restrictions are otherwise unchanged.
 */
function visibilityConditions(
  userId: number,
  roleIds: number[],
  canManageAll: boolean,
  canSeeUnassigned: boolean
): SQL[] {
  if (canManageAll) return []

  const clauses: SQL[] = [eq(tasks.assignedUserId, userId)]

  if (roleIds.length > 0) {
    clauses.push(inArray(tasks.assignedRoleId, roleIds))
  }

  if (canSeeUnassigned) {
    clauses.push(
      and(isNull(tasks.assignedUserId), isNull(tasks.assignedRoleId)) as SQL
    )
  }

  return [or(...clauses) as SQL]
}

function buildConditions(
  userId: number,
  roleIds: number[],
  canManageAll: boolean,
  canSeeUnassigned: boolean,
  query: TaskListQuery
): SQL[] {
  const conditions = visibilityConditions(
    userId,
    roleIds,
    canManageAll,
    canSeeUnassigned
  )

  if (query.status === "open") {
    conditions.push(inArray(tasks.status, OPEN_TASK_STATUSES))
  } else if (query.status && query.status !== "all") {
    conditions.push(eq(tasks.status, query.status))
  }

  if (query.types && query.types.length > 0) {
    conditions.push(inArray(tasks.type, query.types))
  } else if (query.type && query.type !== "all") {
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
  completedByName: completedUser.name,
  cancelledAt: tasks.cancelledAt,
  cancelledByName: cancelledUser.name,
  completionReason: sql<string | null>`(
    SELECT th.note FROM task_history th
    WHERE th.task_id = ${tasks.id}
      AND th.event_type IN ('completed', 'cancelled')
    ORDER BY th.id DESC
    LIMIT 1
  )`,
  completionSource: sql<"manual" | "automatic" | null>`(
    SELECT CASE
      WHEN th.metadata IS NOT NULL
        AND json_extract(th.metadata, '$.source') = 'automatic' THEN 'automatic'
      WHEN th.metadata IS NOT NULL
        AND json_extract(th.metadata, '$.source') = 'manual' THEN 'manual'
      WHEN th.actor_id IS NULL THEN 'automatic'
      ELSE 'manual'
    END
    FROM task_history th
    WHERE th.task_id = ${tasks.id}
      AND th.event_type IN ('completed', 'cancelled')
    ORDER BY th.id DESC
    LIMIT 1
  )`,
}

const priorityOrder = sql`CASE ${tasks.priority} WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END`

/*
 * Completed and cancelled work is terminal, so it always comes after every
 * actionable task regardless of type, priority, or assignment.
 */
function taskCompletionOrder() {
  return sql`CASE
    WHEN ${inArray(tasks.status, ["completed", "cancelled"] as const)} THEN 1
    ELSE 0
  END`
}

/*
 * Fulfillment work moves through a fixed workflow. Sorting by the latest stage
 * first keeps tasks closest to completion at the top of the actionable list.
 * Types outside the shipment/fulfillment flow share the final fallback rank.
 */
function workflowStageOrder() {
  return sql`CASE ${tasks.type}
    WHEN 'delivery_exception' THEN 0
    WHEN 'delivery_failure' THEN 1
    WHEN 'cod_collection' THEN 2
    WHEN 'courier_delivery' THEN 3
    WHEN 'courier_assignment' THEN 4
    WHEN 'order_fulfillment' THEN 5
    ELSE 6
  END`
}

/*
 * Tiered list ordering, evaluated by SQLite before LIMIT/OFFSET:
 *   0 - open task assigned directly to the current user
 *   1 - any other open task the user can see
 *   2 - completed or cancelled tasks
 *
 * Keeping this in the query (instead of sorting the page in memory) means the
 * order stays stable across pagination and after assignment/status changes.
 */
function taskTierOrder(userId: number) {
  const open = inArray(tasks.status, OPEN_TASK_STATUSES)
  return sql`CASE
    WHEN ${open} AND ${eq(tasks.assignedUserId, userId)} THEN 0
    WHEN ${open} THEN 1
    ELSE 2
  END`
}

export async function getTasksRepository(
  userId: number,
  roleIds: number[],
  canManageAll: boolean,
  canSeeUnassigned: boolean,
  query: TaskListQuery
) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 1), 50)
  const conditions = buildConditions(
    userId,
    roleIds,
    canManageAll,
    canSeeUnassigned,
    query
  )
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select(taskListSelect)
    .from(tasks)
    .leftJoin(assignedUser, eq(assignedUser.id, tasks.assignedUserId))
    .leftJoin(roles, eq(roles.id, tasks.assignedRoleId))
    .leftJoin(completedUser, eq(completedUser.id, tasks.completedBy))
    .leftJoin(cancelledUser, eq(cancelledUser.id, tasks.cancelledBy))
    .where(where)
    .orderBy(
      taskCompletionOrder(),
      workflowStageOrder(),
      taskTierOrder(userId),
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
    canManageAll,
    canSeeUnassigned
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
  canManageAll: boolean,
  canSeeUnassigned: boolean
) {
  const now = new Date()
  const visibility = visibilityConditions(
    userId,
    roleIds,
    canManageAll,
    canSeeUnassigned
  )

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
      metadata: taskHistory.metadata,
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
    .leftJoin(completedUser, eq(completedUser.id, tasks.completedBy))
    .leftJoin(cancelledUser, eq(cancelledUser.id, tasks.cancelledBy))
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
    .leftJoin(completedUser, eq(completedUser.id, tasks.completedBy))
    .leftJoin(cancelledUser, eq(cancelledUser.id, tasks.cancelledBy))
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

function permissionListSql(permissionKeys: string[]) {
  return sql.join(
    permissionKeys.map((key) => sql`${key}`),
    sql`, `
  )
}

/**
 * Effective permissions are granted exclusively by roles (see findUserById), so
 * this mirrors the authorization source of truth and never looks at the legacy
 * `users.role` column. The super admin role implies every permission.
 */
function staffCanExecuteSql(permissionKeys: string[]) {
  return sql`EXISTS (
    SELECT 1
    FROM user_roles ur
    INNER JOIN roles r ON r.id = ur.role_id
    LEFT JOIN role_permissions rp ON rp.role_id = r.id
    LEFT JOIN permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = "users"."id"
      AND ur.is_active = 1
      AND r.deleted_at IS NULL
      AND (r.is_super_admin = 1 OR p.key IN (${permissionListSql(permissionKeys)}))
  )`
}

function roleCanExecuteSql(permissionKeys: string[]) {
  return sql`(
    ${roles.isSuperAdmin} = 1
    OR EXISTS (
      SELECT 1
      FROM role_permissions rp
      INNER JOIN permissions p ON p.id = rp.permission_id
      WHERE rp.role_id = ${roles.id}
        AND p.key IN (${permissionListSql(permissionKeys)})
    )
  )`
}

/**
 * Assignable staff are active accounts that hold at least one active role and,
 * when `permissionKeys` is supplied, can actually perform the task they would
 * receive (task execution permission, not task assignment permission).
 */
export async function getAssignableStaffRepository(
  permissionKeys: string[] = []
) {
  const conditions: SQL[] = [
    eq(staffProfiles.isActive, true),
    eq(users.isActive, true),
    sql`EXISTS (
      SELECT 1 FROM user_roles ur
      WHERE ur.user_id = "users"."id" AND ur.is_active = 1
    )`,
  ]

  if (permissionKeys.length > 0) {
    conditions.push(staffCanExecuteSql(permissionKeys))
  }

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(and(...conditions))
    .orderBy(asc(users.name), asc(users.id))
}

/**
 * Assignable roles must be able to execute the task they receive. Roles are the
 * only source of permissions in this system, so a role that grants none of the
 * required permissions would produce work its members cannot complete.
 */
export async function getAssignableRolesRepository(
  permissionKeys: string[] = []
) {
  const conditions: SQL[] = [sql`${roles.deletedAt} IS NULL`]

  if (permissionKeys.length > 0) {
    conditions.push(roleCanExecuteSql(permissionKeys))
  }

  return db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
    })
    .from(roles)
    .where(and(...conditions))
    .orderBy(asc(roles.name), asc(roles.id))
}

export async function isEligibleTaskAssigneeRepository(
  userId: number,
  permissionKeys: string[]
): Promise<boolean> {
  if (permissionKeys.length === 0) return true

  const row = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        eq(users.isActive, true),
        staffCanExecuteSql(permissionKeys)
      )
    )
    .limit(1)

  return Boolean(row[0])
}

export async function roleCanExecuteTaskRepository(
  roleId: number,
  permissionKeys: string[]
): Promise<boolean> {
  if (permissionKeys.length === 0) return true

  const row = await db
    .select({ id: roles.id })
    .from(roles)
    .where(
      and(
        eq(roles.id, roleId),
        sql`${roles.deletedAt} IS NULL`,
        roleCanExecuteSql(permissionKeys)
      )
    )
    .limit(1)

  return Boolean(row[0])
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

/**
 * Raw row lookup by id. Visibility is enforced by the service (`canSeeTask`),
 * so this must never be treated as an authorization boundary.
 */
export async function getTaskByIdRepository(
  taskId: number
) {
  const rows = await db
    .select({
      id: tasks.id,
      type: tasks.type,
      title: tasks.title,
      notes: tasks.notes,
      status: tasks.status,
      relatedType: tasks.relatedType,
      relatedId: tasks.relatedId,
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
  canManageAll: boolean,
  canSeeUnassigned: boolean
) {
  const conditions = visibilityConditions(
    userId,
    roleIds,
    canManageAll,
    canSeeUnassigned
  )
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
