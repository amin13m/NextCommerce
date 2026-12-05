"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  taskAssignSchema,
  taskNoteSchema,
  taskStatusUpdateSchema,
} from "../schema"
import {
  addTaskNote,
  assignTask,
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

export async function assignTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const actor = await requirePermission("tasks.assign")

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

/* Form-compatible quick action used by the task list. */
export async function quickTaskStatusFormAction(
  formData: FormData
): Promise<void> {
  const actor = await requirePermission("tasks.manage")

  const parsed = taskStatusUpdateSchema.safeParse({
    taskId: formData.get("taskId"),
    status: formData.get("status"),
    note: formData.get("note") || undefined,
  })

  if (!parsed.success) return

  const result = await updateTaskStatus(
    actor,
    parsed.data.taskId,
    parsed.data.status,
    parsed.data.note
  )

  if (result.success) {
    revalidateTask(parsed.data.taskId)
  }
}
