import type { SafeUser } from "@/app/feature/auth/types"
import { PERMISSIONS } from "@/app/feature/rbac/defaults"

import {
  canOverrideCompletion,
  canReopenTasks,
  getAllowedTaskTransitions,
  getTaskCompletionPolicy,
  getTaskExecutionPermissions,
} from "./policy"
import {
  addTaskNoteRepository,
  getAssignableRolesRepository,
  getAssignableStaffRepository,
  getOpenTasksForActorRepository,
  getTaskCountsRepository,
  getTaskDetailRepository,
  getTaskTypeCountsRepository,
  getTasksRepository,
  getTaskByIdRepository,
  isActiveStaffUserRepository,
  isEligibleTaskAssigneeRepository,
  isProtectedAssigneeRepository,
  reassignTaskRepository,
  releaseTaskRepository,
  roleCanExecuteTaskRepository,
  roleExistsRepository,
  startTaskRepository,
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

/* ==========================================================================
   PERMISSIONS
   ========================================================================== */

function hasPermission(user: SafeUser, key: string): boolean {
  return user.isSuperAdmin || user.permissions.includes(key)
}

export function canManageAllTasks(user: SafeUser): boolean {
  return hasPermission(user, "tasks.manage_all")
}

export function canAssignTasks(user: SafeUser): boolean {
  return (
    canManageAllTasks(user) ||
    user.permissions.includes("tasks.assign") ||
    user.permissions.includes("tasks.reassign") ||
    user.permissions.includes("tasks.unassign")
  )
}

export function canReopenTask(user: SafeUser): boolean {
  return canReopenTasks(user)
}

/* ==========================================================================
   CLAIM / RELEASE / VISIBILITY RULES
   --------------------------------------------------------------------------
   Server Actions and this service apply the same rule for the same operation.
   The permission lists below are the single source of truth for both, so an
   action can never be stricter or looser than the service behind it.
   ========================================================================== */

export const START_TASK_PERMISSIONS = ["tasks.manage"] as const

export const RELEASE_TASK_PERMISSIONS = [
  "tasks.manage",
  "tasks.unassign",
  "tasks.manage_all",
] as const

export function canStartTask(user: SafeUser): boolean {
  return START_TASK_PERMISSIONS.some((permission) =>
    hasPermission(user, permission)
  )
}

/** Releasing your own assignment keeps the workflow permission requirement. */
export function canReleaseOwnTask(user: SafeUser): boolean {
  return hasPermission(user, "tasks.manage")
}

export function canReleaseOthersTask(user: SafeUser): boolean {
  return canManageAllTasks(user) || user.permissions.includes("tasks.unassign")
}

/** Unassigned tasks are visible to actors who are allowed to pick work up. */
export function canSeeUnassignedTasks(user: SafeUser): boolean {
  return (
    canManageAllTasks(user) ||
    user.permissions.includes("tasks.manage") ||
    user.permissions.includes("tasks.assign")
  )
}

function roleIds(user: SafeUser): number[] {
  return user.roles.map((role) => role.id)
}

function permissionNames(keys: string[]): string[] {
  return keys.map(
    (key) =>
      PERMISSIONS.find((permission) => permission.key === key)?.name ?? key
  )
}

/**
 * Assignment permission and execution permission are deliberately separate:
 * an actor may reassign work, but the recipient must be able to perform the
 * task's business operation. This runs on every path (single, reassignment and
 * the task UI options) so a direct server call cannot bypass it.
 */
async function checkTaskAssigneeEligibility(
  task: { type: string },
  assignedUserId: number | null,
  assignedRoleId: number | null
): Promise<TaskActionState | null> {
  const required = getTaskExecutionPermissions(task)

  if (required.length === 0) return null

  const labels = permissionNames(required).join(" یا ")

  if (
    assignedUserId !== null &&
    !(await isEligibleTaskAssigneeRepository(assignedUserId, required))
  ) {
    return {
      success: false,
      message: `کاربر انتخاب‌شده مجوز اجرای این وظیفه را ندارد. مسئول وظیفه باید دسترسی «${labels}» را داشته باشد.`,
    }
  }

  if (
    assignedRoleId !== null &&
    !(await roleCanExecuteTaskRepository(assignedRoleId, required))
  ) {
    return {
      success: false,
      message: `نقش انتخاب‌شده مجوز اجرای این وظیفه را ندارد. نقش مسئول باید دسترسی «${labels}» را داشته باشد.`,
    }
  }

  return null
}

type TaskAssignmentShape = {
  id?: number
  type?: string
  status: TaskStatus | string
  assignedUserId: number | null
  assignedRoleId: number | null
  relatedType?: string | null
}

/**
 * Detail-page visibility. `visibilityConditions` in the repository is the SQL
 * mirror of this function and must stay identical to it.
 */
function canSeeTask(user: SafeUser, task: TaskAssignmentShape): boolean {
  if (canManageAllTasks(user)) return true
  if (task.assignedUserId === user.id) return true
  if (task.assignedUserId === null && task.assignedRoleId === null) {
    return canSeeUnassignedTasks(user)
  }
  return (
    task.assignedRoleId !== null &&
    roleIds(user).includes(task.assignedRoleId)
  )
}

function canManageTask(user: SafeUser, task: TaskAssignmentShape): boolean {
  if (user.isSuperAdmin) return true
  if (!user.permissions.includes("tasks.manage")) return false
  if (canManageAllTasks(user)) return true
  return canSeeTask(user, task)
}

/* ==========================================================================
   LIST / DETAIL
   ========================================================================== */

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
  completedByName: string | null
  cancelledAt: Date | null
  cancelledByName: string | null
  completionReason: string | null
  completionSource: string | null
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
    completedByName: row.completedByName,
    cancelledAt: row.cancelledAt,
    cancelledByName: row.cancelledByName,
    completionReason: row.completionReason,
    completionSource:
      row.completionSource === "automatic" || row.completionSource === "manual"
        ? row.completionSource
        : null,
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
      canSeeUnassignedTasks(user),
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

  if (!canSeeTask(user, item)) return null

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
    metadata: parseMetadata(row.metadata),
    createdAt: row.createdAt,
  }))

  return {
    ...item,
    createdByName: result.task.createdByName,
    history,
  }
}

function parseMetadata(value: string | null): Record<string, unknown> | null {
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

/* ==========================================================================
   STATUS CHANGES
   ========================================================================== */

export function getTaskTransitionsForUser(
  user: SafeUser,
  task: {
    status: TaskStatus
    type: string
    relatedType: string | null
  }
): TaskStatus[] {
  return getAllowedTaskTransitions({
    status: task.status,
    type: task.type,
    relatedType: task.relatedType,
    canReopen: canReopenTasks(user),
    canOverrideCompletion: canOverrideCompletion(user),
  })
}

export async function updateTaskStatus(
  user: SafeUser,
  taskId: number,
  status: TaskStatus,
  note?: string
): Promise<TaskActionState> {
  if (!hasPermission(user, "tasks.manage")) {
    return {
      success: false,
      message: "برای تغییر وضعیت وظیفه دسترسی مدیریت وظایف لازم است.",
    }
  }

  const task = await getTaskByIdRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (!canManageTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  const fromStatus = task.status as TaskStatus

  if (status === "in_progress" && fromStatus === "completed") {
    return reopenTask(user, taskId, note ?? "")
  }

  const allowed = getTaskTransitionsForUser(user, {
    status: fromStatus,
    type: task.type,
    relatedType: task.relatedType,
  })

  if (!allowed.includes(status)) {
    return {
      success: false,
      message:
        fromStatus === "completed"
          ? "بازگشایی این وظیفه به دسترسی بازگشایی و ثبت دلیل نیاز دارد."
          : "این تغییر وضعیت برای نوع وظیفه مجاز نیست.",
    }
  }

  const policy = getTaskCompletionPolicy({
    type: task.type,
    relatedType: task.relatedType,
  })

  const trimmedNote = note?.trim() ?? ""

  if (status === "completed") {
    if (policy.requiresReason && !trimmedNote) {
      return {
        success: false,
        message: `ثبت دلیل الزامی است. ${policy.description}`,
      }
    }

    if (policy.mode === "business" && !canOverrideCompletion(user)) {
      return {
        success: false,
        message: policy.description,
      }
    }

    if (policy.mode === "business" && !trimmedNote) {
      return {
        success: false,
        message:
          "تکمیل دستی این وظیفه فقط با مجوز مدیریت همه وظایف و ثبت دلیل امکان‌پذیر است.",
      }
    }
  }

  const result = updateTaskStatusRepository(taskId, status, user.id, note, {
    expectedAssignedUserId: task.assignedUserId,
    expectedAssignedRoleId: task.assignedRoleId,
    source: "manual",
    metadata:
      status === "completed" && policy.mode === "business"
        ? { override: true, rule: policy.rule ?? null, reason: trimmedNote }
        : { reason: trimmedNote || null },
  })

  return result
}

export async function reopenTask(
  user: SafeUser,
  taskId: number,
  note: string
): Promise<TaskActionState> {
  if (!canReopenTasks(user)) {
    return {
      success: false,
      message: "برای بازگشایی وظیفه دسترسی اختصاصی بازگشایی لازم است.",
    }
  }

  const task = await getTaskByIdRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (task.status !== "completed") {
    return {
      success: false,
      message: "تنها وظیفه تکمیل‌شده قابل بازگشایی است.",
    }
  }

  if (!canManageTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  const trimmed = note.trim()
  if (!trimmed) {
    return {
      success: false,
      message: "ثبت دلیل بازگشایی الزامی است.",
    }
  }

  return updateTaskStatusRepository(
    taskId,
    "in_progress",
    user.id,
    trimmed,
    {
      expectedAssignedUserId: task.assignedUserId,
      expectedAssignedRoleId: task.assignedRoleId,
      source: "manual",
      metadata: { reason: trimmed, action: "reopen" },
    }
  )
}

/* ==========================================================================
   CLAIM / START / RELEASE
   ========================================================================== */

export async function startTask(
  user: SafeUser,
  taskId: number,
  note?: string
): Promise<TaskActionState> {
  if (!canStartTask(user)) {
    return {
      success: false,
      message: "برای شروع وظیفه دسترسی مدیریت وظایف لازم است.",
    }
  }

  const task = await getTaskByIdRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (!canSeeTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  if (
    task.assignedUserId !== null &&
    task.assignedUserId !== user.id &&
    !canManageAllTasks(user)
  ) {
    return {
      success: false,
      message: "این وظیفه به کاربر دیگری تخصیص یافته است.",
    }
  }

  return startTaskRepository(taskId, user.id, {
    canTakeOver:
      canManageAllTasks(user) || user.permissions.includes("tasks.reassign"),
    note,
  })
}

export async function releaseTask(
  user: SafeUser,
  taskId: number,
  note?: string
): Promise<TaskActionState> {
  const task = await getTaskByIdRepository(taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (task.assignedUserId === null) {
    return {
      success: false,
      message: "این وظیفه در حال حاضر مسئول مشخصی ندارد.",
    }
  }

  const releasingOther = task.assignedUserId !== user.id
  const canReleaseOther = canReleaseOthersTask(user)

  if (releasingOther && !canReleaseOther) {
    return {
      success: false,
      message: "برای برداشتن مسئولیت کاربر دیگر دسترسی لازم را ندارید.",
    }
  }

  if (!releasingOther && !canReleaseOwnTask(user)) {
    return {
      success: false,
      message: "برای لغو مسئولیت وظیفه دسترسی مدیریت وظایف لازم است.",
    }
  }

  if (!canSeeTask(user, task) && !canReleaseOther) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  return releaseTaskRepository(taskId, user.id, note, {
    canReleaseOther,
  })
}

/* ==========================================================================
   ASSIGNMENT
   ========================================================================== */

export async function assignTask(
  user: SafeUser,
  input: {
    taskId: number
    assignedUserId?: number | null
    assignedRoleId?: number | null
    note?: string | null
  }
): Promise<TaskActionState> {
  const task = await getTaskByIdRepository(input.taskId)
  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  /*
   * Assignment is authorized by the assignment permissions themselves
   * (tasks.assign / tasks.reassign / tasks.unassign) plus task visibility.
   * `tasks.manage` must not be required just to hand work to someone else.
   */
  if (!canManageAllTasks(user) && !canSeeTask(user, task)) {
    return {
      success: false,
      message: "این وظیفه به شما یا نقش شما تخصیص داده نشده است.",
    }
  }

  if (["completed", "cancelled"].includes(task.status)) {
    return {
      success: false,
      message: "وظیفه بسته‌شده قابل تخصیص مجدد نیست.",
    }
  }

  const assignedUserId = input.assignedUserId ?? null
  const assignedRoleId = input.assignedRoleId ?? null
  const currentUserId = task.assignedUserId ?? null
  const currentRoleId = task.assignedRoleId ?? null

  const unchanged =
    assignedUserId === currentUserId && assignedRoleId === currentRoleId

  if (unchanged) {
    return { success: true, message: "مسئول وظیفه تغییری نکرد.", taskId: task.id }
  }

  const hadAssignment = currentUserId !== null || currentRoleId !== null
  const hasAssignment = assignedUserId !== null || assignedRoleId !== null

  if (hadAssignment && !hasAssignment) {
    if (!canManageAllTasks(user) && !user.permissions.includes("tasks.unassign")) {
      return {
        success: false,
        message:
          "برای برداشتن مسئول وظیفه دسترسی برداشتن مسئولیت لازم است. برای لغو مسئولیت خود از دکمه «لغو مسئولیت من» استفاده کنید.",
      }
    }
  } else if (hadAssignment) {
    if (!canManageAllTasks(user) && !user.permissions.includes("tasks.reassign")) {
      return {
        success: false,
        message: "برای تغییر مسئول وظیفه دسترسی تغییر مسئول لازم است.",
      }
    }
  } else if (!canManageAllTasks(user) && !user.permissions.includes("tasks.assign")) {
    return {
      success: false,
      message: "برای تخصیص وظیفه دسترسی تخصیص وظایف لازم است.",
    }
  }

  if (
    currentUserId !== null &&
    currentUserId !== user.id &&
    !canManageAllTasks(user) &&
    (await isProtectedAssigneeRepository(currentUserId))
  ) {
    return {
      success: false,
      message:
        "این وظیفه در اختیار یک مدیر است و تغییر آن فقط با مجوز مدیریت همه وظایف امکان‌پذیر است.",
    }
  }

  const trimmedNote = input.note?.trim() ?? ""

  if (
    canManageAllTasks(user) &&
    currentUserId !== null &&
    currentUserId !== user.id &&
    (await isProtectedAssigneeRepository(currentUserId)) &&
    !trimmedNote
  ) {
    return {
      success: false,
      message: "برای تغییر وظیفه تحت مسئولیت مدیر، ثبت دلیل الزامی است.",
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

  const ineligible = await checkTaskAssigneeEligibility(
    task,
    assignedUserId,
    assignedRoleId
  )

  if (ineligible) return ineligible

  const result = reassignTaskRepository(
    input.taskId,
    { assignedUserId, assignedRoleId },
    user.id,
    {
      note: input.note,
      expectedAssignedUserId: currentUserId,
      expectedAssignedRoleId: currentRoleId,
      permissions: {
        canAssign:
          canManageAllTasks(user) ||
          user.permissions.includes("tasks.assign"),
        canReassign:
          canManageAllTasks(user) ||
          user.permissions.includes("tasks.reassign"),
        canUnassign:
          canManageAllTasks(user) ||
          user.permissions.includes("tasks.unassign"),
        canManageAll: canManageAllTasks(user),
      },
      metadata: {
        previousAssignedUserId: currentUserId,
        previousAssignedRoleId: currentRoleId,
        managerOverride: canManageAllTasks(user) && !hadAssignment,
      },
    }
  )

  return result
}

/* ==========================================================================
   BUSINESS-AWARE COMPLETION
   ========================================================================== */

/**
 * Called only after a task-detail business operation has already succeeded.
 * It re-reads the task so a concurrent automatic completion is not overwritten,
 * and it never runs when the operation failed.
 */
export async function completeTaskAfterBusinessAction(
  user: SafeUser,
  taskId: number,
  input: {
    rule: string
    note: string
    entityType: string
    entityId: number
    operation: string
  }
): Promise<TaskActionState> {
  const task = await getTaskByIdRepository(taskId)

  if (!task) {
    return { success: false, message: "وظیفه پیدا نشد." }
  }

  if (task.status === "completed") {
    return {
      success: true,
      message: "عملیات انجام شد و وظیفه از قبل تکمیل شده بود.",
      taskId,
    }
  }

  if (task.status === "cancelled") {
    return {
      success: false,
      message: "وظیفه لغو شده است و قابل تکمیل نیست.",
    }
  }

  return updateTaskStatusRepository(taskId, "completed", user.id, input.note, {
    expectedAssignedUserId: task.assignedUserId,
    expectedAssignedRoleId: task.assignedRoleId,
    source: "manual",
    metadata: {
      rule: input.rule,
      entityType: input.entityType,
      entityId: input.entityId,
      operation: input.operation,
      reason: input.note,
    },
  })
}

/* ==========================================================================
   NOTES / COUNTS / OPTIONS
   ========================================================================== */

export async function addTaskNote(
  user: SafeUser,
  taskId: number,
  note: string
): Promise<TaskActionState> {
  if (!hasPermission(user, "tasks.manage")) {
    return {
      success: false,
      message: "برای ثبت یادداشت دسترسی مدیریت وظایف لازم است.",
    }
  }

  const task = await getTaskByIdRepository(taskId)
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
    canManageAllTasks(user),
    canSeeUnassignedTasks(user)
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
    canManageAllTasks(user),
    canSeeUnassignedTasks(user)
  )

  return Object.fromEntries(
    rows.map((row) => [row.type, Number(row.count ?? 0)])
  )
}

export async function getTaskAssignmentOptions(
  user: SafeUser,
  task: { type: string }
) {
  if (!canAssignTasks(user)) {
    return { staff: [], roles: [], requiredPermissions: [] as string[] }
  }

  const required = getTaskExecutionPermissions(task)

  const [staff, roles] = await Promise.all([
    getAssignableStaffRepository(required),
    getAssignableRolesRepository(required),
  ])

  return {
    staff,
    roles,
    requiredPermissions: permissionNames(required),
  }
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
