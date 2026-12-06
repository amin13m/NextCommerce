"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import {
  requireAnyPermission,
  requirePermission,
} from "@/app/feature/auth/auth"

import {
  taskAssignSchema,
  taskClaimSchema,
  taskNoteSchema,
  taskReopenSchema,
  taskReleaseSchema,
  taskStatusUpdateSchema,
} from "../schema"
import {
  addTaskNote,
  assignTask,
  RELEASE_TASK_PERMISSIONS,
  releaseTask,
  reopenTask,
  START_TASK_PERMISSIONS,
  startTask,
  updateTaskStatus,
} from "../service"
import type { TaskActionState } from "../types"

function revalidateTask(taskId?: number) {
  revalidatePath("/admin")
  revalidatePath("/admin/tasks")
  revalidatePath("/admin/notifications")

  if (taskId) {
    revalidatePath(`/admin/tasks/${taskId}`)
  }
}

export async function updateTaskStatusAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requirePermission("tasks.manage")

  const parsed = taskStatusUpdateSchema.safeParse({
    taskId: formData.get("taskId"),
    status: formData.get("status"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات ارسال‌شده معتبر نیست.",
    }
  }

  const result = await updateTaskStatus(
    actor,
    parsed.data.taskId,
    parsed.data.status,
    parsed.data.note
  )

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

export async function reopenTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requirePermission("tasks.reopen")

  const parsed = taskReopenSchema.safeParse({
    taskId: formData.get("taskId"),
    note: formData.get("note"),
  })

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست.",
    }
  }

  const result = await reopenTask(actor, parsed.data.taskId, parsed.data.note)

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

export async function startTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requireAnyPermission([...START_TASK_PERMISSIONS])

  const parsed = taskClaimSchema.safeParse({
    taskId: formData.get("taskId"),
  })

  if (!parsed.success) {
    return { success: false, message: "شناسه وظیفه معتبر نیست." }
  }

  const result = await startTask(actor, parsed.data.taskId)

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

export async function releaseTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requireAnyPermission([...RELEASE_TASK_PERMISSIONS])

  const parsed = taskReleaseSchema.safeParse({
    taskId: formData.get("taskId"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست.",
    }
  }

  const result = await releaseTask(actor, parsed.data.taskId, parsed.data.note)

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

export async function assignTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requireAnyPermission([
    "tasks.manage",
    "tasks.assign",
    "tasks.reassign",
    "tasks.unassign",
  ])

  const parsed = taskAssignSchema.safeParse({
    taskId: formData.get("taskId"),
    assignedUserId: formData.get("assignedUserId") ?? "",
    assignedRoleId: formData.get("assignedRoleId") ?? "",
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات ارسال‌شده معتبر نیست.",
    }
  }

  const result = await assignTask(actor, {
    taskId: parsed.data.taskId,
    assignedUserId:
      Number(parsed.data.assignedUserId) > 0
        ? Number(parsed.data.assignedUserId)
        : null,
    assignedRoleId:
      Number(parsed.data.assignedRoleId) > 0
        ? Number(parsed.data.assignedRoleId)
        : null,
    note: parsed.data.note,
  })

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

export async function addTaskNoteAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requirePermission("tasks.manage")

  const parsed = taskNoteSchema.safeParse({
    taskId: formData.get("taskId"),
    note: formData.get("note"),
  })

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "متن یادداشت معتبر نیست.",
    }
  }

  const result = await addTaskNote(actor, parsed.data.taskId, parsed.data.note)

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }

  return result
}

/* ==========================================================================
   QUICK ACTIONS (task list)
   --------------------------------------------------------------------------
   These are plain form actions, so the outcome is carried back in the URL and
   rendered as a banner on the list page instead of being silently discarded.
   ========================================================================== */

function redirectWithResult(
  formData: FormData,
  result: TaskActionState
) {
  const redirectTo = String(formData.get("redirectTo") || "/admin/tasks")
  const url = new URL(redirectTo, "http://local")

  url.searchParams.set("notice", result.message ?? "")
  url.searchParams.set("noticeType", result.success ? "success" : "error")

  redirect(`${url.pathname}${url.search}`)
}

export async function quickTaskStartFormAction(
  formData: FormData
): Promise<void> {
  const actor = await requireAnyPermission([...START_TASK_PERMISSIONS])

  const parsed = taskClaimSchema.safeParse({
    taskId: formData.get("taskId"),
  })

  if (!parsed.success) {
    redirectWithResult(formData, {
      success: false,
      message: "شناسه وظیفه معتبر نیست.",
    })
    return
  }

  const result = await startTask(actor, parsed.data.taskId)
  if (result.success) revalidateTask(parsed.data.taskId)
  redirectWithResult(formData, result)
}

export async function quickTaskStatusFormAction(
  formData: FormData
): Promise<void> {
  const actor = await requirePermission("tasks.manage")

  const parsed = taskStatusUpdateSchema.safeParse({
    taskId: formData.get("taskId"),
    status: formData.get("status"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    redirectWithResult(formData, {
      success: false,
      message: "اطلاعات ارسال‌شده معتبر نیست.",
    })
    return
  }

  const result = await updateTaskStatus(
    actor,
    parsed.data.taskId,
    parsed.data.status,
    parsed.data.note
  )

  if (result.success) revalidateTask(parsed.data.taskId)
  redirectWithResult(formData, result)
}

export async function quickTaskReleaseFormAction(
  formData: FormData
): Promise<void> {
  const actor = await requireAnyPermission([...RELEASE_TASK_PERMISSIONS])

  const parsed = taskReleaseSchema.safeParse({
    taskId: formData.get("taskId"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) {
    redirectWithResult(formData, {
      success: false,
      message: "اطلاعات معتبر نیست.",
    })
    return
  }

  const result = await releaseTask(actor, parsed.data.taskId, parsed.data.note)
  if (result.success) revalidateTask(parsed.data.taskId)
  redirectWithResult(formData, result)
}
