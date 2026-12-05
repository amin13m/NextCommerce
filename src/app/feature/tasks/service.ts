import type { SafeUser } from "@/app/feature/auth/types"

import {
  addTaskNoteRepository,
  assignTaskRepository,
  getAssignableRolesRepository,
  getAssignableStaffRepository,
  getOpenTasksForActorRepository,
  getTaskCountsRepository,
  getTaskDetailRepository,
  getTaskTypeCountsRepository,
  getTasksRepository,
  getVisibleTaskRepository,
  isActiveStaffUserRepository,
  roleExistsRepository,
  updateTaskStatusRepository,
} from "./repository"
import type {
  TaskActionState,
  TaskCounts,
  TaskDetail,
  TaskHistoryItem,
  TaskListItem,
  TaskListQuery,
  TaskListResult,
  TaskPriority,
  TaskStatus,
} from "./types"

export function canManageAllTasks(user: SafeUser): boolean {
  return (
    user.isSuperAdmin || user.permissions.includes("tasks.assign")
  )
}

function roleIds(user: SafeUser): number[] {
  return user.roles.map((role) => role.id)
}

function canManageTask(
  user: SafeUser,
  task: { assignedUserId: number | null; assignedRoleId: number | null }
): boolean {
  if (user.isSuperAdmin) return true
  if (!user.permissions.includes("tasks.manage")) return false
  if (canManageAllTasks(user)) return true

  return (
    task.assignedUserId === user.id ||
    (task.assignedRoleId !== null &&
      roleIds(user).includes(task.assignedRoleId))
  )
}

function toListItem(row: {
  id: number
  type: string
  title: string
  description: string | null
  status: string
  priority: string
  assignedUserId: number | null
  assignedUserName: string | null
  assignedRoleId: number | null
  assignedRoleName: string | null
  relatedType: string | null
  relatedId: number | null
  dueDate: Date | null
  notes: string | null
  createdAt: Date
  updatedAt: Date
  completedAt: Date | null
  cancelledAt: Date | null
}): TaskListItem {
  const status = row.status as TaskStatus

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    status,
    priority: row.priority as TaskPriority,
    assignedUserId: row.assignedUserId,
    assignedUserName: row.assignedUserName,
    assignedRoleId: row.assignedRoleId,
    assignedRoleName: row.assignedRoleName,
    relatedType: row.relatedType,
    relatedId: row.relatedId,
    dueDate: row.dueDate,
    notes: row.notes,
    isOverdue:
      row.dueDate !== null &&
      ["pending", "in_progress", "waiting"].includes(status) &&
      row.dueDate.getTime() < Date.now(),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt,
    cancelledAt: row.cancelledAt,
  }
}

export async function getTasks(
  user: SafeUser,
  query: TaskListQuery
): Promise<TaskListResult> {
  const { rows, total, openCount, page, pageSize } =
    await getTasksRepository(
      user.id,
      roleIds(user),
      canManageAllTasks(user),
      query
    )

  return {
    items: rows.map(toListItem),
    total,
    openCount,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getTaskDetail(
  user: SafeUser,
  taskId: number
): Promise<TaskDetail | null> {
  if (!Number.isInteger(taskId) || taskId <= 0) return null

  const result = await getTaskDetailRepository(taskId)
  if (!result) return null

  const item = toListItem(result.task)

  if (!canManageAllTasks(user)) {
    const visible =
      item.assignedUserId === user.id ||
      (item.assignedRoleId !== null &&
        roleIds(user).includes(item.assignedRoleId))

    if (!visible) return null
  }

  const history: TaskHistoryItem[] = result.history.map((row) => ({
    id: row.id,
    eventType: row.eventType,
    fromStatus: (row.fromStatus ?? null) as TaskStatus | null,
    toStatus: (row.toStatus ?? null) as TaskStatus | null,
    fromUserName: row.fromUserName,
    toUserName: row.toUserName,
    fromRoleName: row.fromRoleName,
    toRoleName: row.toRoleName,
    actorName: row.actorName,
    note: row.note,
    createdAt: row.createdAt,
  }))

  return {
    ...item,
    createdByName: result.task.createdByName,
    completedByName: result.task.completedByName,
    cancelledByName: result.task.cancelledByName,
    history,
  }
}

export async function updateTaskStatus(
  user: SafeUser,
  taskId: number,
  status: TaskStatus,
  note?: string
): Promise<TaskActionState> {
  if (!user.isSuperAdmin && !user.permissions.includes("tasks.manage")) {
    return {
      success: false,
      message: "برای تغییر وضعیت وظیفه دسترسی مدیریت وظایف لازم است.",
    }
  }

  const task = await getVisibleTaskRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (!canManageTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  const result = updateTaskStatusRepository(taskId, status, user.id, note)

  return result
}

export async function assignTask(
  user: SafeUser,
  input: {
    taskId: number
    assignedUserId?: number | null
    assignedRoleId?: number | null
    note?: string | null
  }
): Promise<TaskActionState> {
  if (!user.isSuperAdmin && !user.permissions.includes("tasks.assign")) {
    return {
      success: false,
      message: "برای تخصیص وظیفه دسترسی تخصیص وظایف لازم است.",
    }
  }

  const task = await getVisibleTaskRepository(input.taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (["completed", "cancelled"].includes(task.status)) {
    return {
      success: false,
      message: "وظیفه بسته‌شده قابل تخصیص مجدد نیست.",
    }
  }

  const assignedUserId = input.assignedUserId ?? null
  const assignedRoleId = input.assignedRoleId ?? null

  if (!assignedUserId && !assignedRoleId) {
    return {
      success: false,
      message: "حداقل یک مسئول (کاربر یا نقش) باید انتخاب شود.",
    }
  }

  if (
    assignedUserId &&
    !(await isActiveStaffUserRepository(assignedUserId))
  ) {
    return {
      success: false,
      message: "کاربر انتخاب‌شده کارمند فعال نیست.",
    }
  }

  if (assignedRoleId && !(await roleExistsRepository(assignedRoleId))) {
    return {
      success: false,
      message: "نقش انتخاب‌شده معتبر نیست.",
    }
  }

  const result = assignTaskRepository(
    input.taskId,
    { assignedUserId, assignedRoleId },
    user.id,
    input.note
  )

  return result
}

export async function addTaskNote(
  user: SafeUser,
  taskId: number,
  note: string
): Promise<TaskActionState> {
  if (!user.isSuperAdmin && !user.permissions.includes("tasks.manage")) {
    return {
      success: false,
      message: "برای ثبت یادداشت دسترسی مدیریت وظایف لازم است.",
    }
  }

  const task = await getVisibleTaskRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (!canManageTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  return addTaskNoteRepository(taskId, note, user.id)
}

export async function getTaskCounts(user: SafeUser): Promise<TaskCounts> {
  const rows = await getTaskCountsRepository(
    user.id,
    roleIds(user),
    canManageAllTasks(user)
  )

  const counts: TaskCounts = {
    open: 0,
    pending: 0,
    inProgress: 0,
    waiting: 0,
    overdue: 0,
    completed: 0,
    cancelled: 0,
  }

  for (const row of rows) {
    const count = Number(row.count ?? 0)
    const overdue = Number(row.overdue ?? 0)

    if (row.status === "pending") counts.pending += count
    if (row.status === "in_progress") counts.inProgress += count
    if (row.status === "waiting") counts.waiting += count
    if (row.status === "completed") counts.completed += count
    if (row.status === "cancelled") counts.cancelled += count
    if (["pending", "in_progress", "waiting"].includes(row.status)) {
      counts.open += count
      counts.overdue += overdue
    }
  }

  return counts
}

export async function getTaskTypeCounts(
  user: SafeUser
): Promise<Record<string, number>> {
  const rows = await getTaskTypeCountsRepository(
    user.id,
    roleIds(user),
    canManageAllTasks(user)
  )

  return Object.fromEntries(
    rows.map((row) => [row.type, Number(row.count ?? 0)])
  )
}

export async function getTaskAssignmentOptions(user: SafeUser) {
  if (!canManageAllTasks(user)) {
    return { staff: [], roles: [] }
  }

  const [staff, roles] = await Promise.all([
    getAssignableStaffRepository(),
    getAssignableRolesRepository(),
  ])

  return { staff, roles }
}

export async function getMyOpenTasks(
  user: SafeUser,
  limit = 5
): Promise<TaskListItem[]> {
  const rows = await getOpenTasksForActorRepository(
    user.id,
    roleIds(user),
    limit
  )

  return rows.map(toListItem)
}
