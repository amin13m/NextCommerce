"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import { Button, FormField, Select, Textarea } from "@/components/ui"

import {
  addTaskNoteAction,
  assignTaskAction,
  releaseTaskAction,
  reopenTaskAction,
  startTaskAction,
  updateTaskStatusAction,
} from "../actions/update"
import {
  TASK_STATUS_META,
  type TaskActionState,
  type TaskStatus,
} from "../types"

const initial: TaskActionState = { success: false, message: "" }

function Feedback({ state }: { state: TaskActionState }) {
  if (!state.message) return null

  return (
    <p
      role="status"
      className={`rounded-xl border p-3 text-xs leading-6 ${
        state.success
          ? "border-success/25 bg-success-soft text-success-strong"
          : "border-danger/25 bg-danger-soft text-danger-strong"
      }`}
    >
      {state.message}
    </p>
  )
}

export function TaskStatusForm({
  taskId,
  allowedStatuses,
  requireNoteForCompletion = false,
}: {
  taskId: number
  allowedStatuses: TaskStatus[]
  requireNoteForCompletion?: boolean
}) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(
    updateTaskStatusAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  if (allowedStatuses.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-muted/60 p-4 text-xs leading-6 text-muted-foreground">
        این وظیفه در وضعیت نهایی قرار دارد و تغییر وضعیت دیگری ندارد.
      </p>
    )
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="taskId" value={taskId} />

      <Feedback state={state} />

      <FormField label="وضعیت جدید" htmlFor="task-status">
        <Select id="task-status" name="status" defaultValue={allowedStatuses[0]}>
          {allowedStatuses.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_META[status].label}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField
        label="یادداشت / دلیل"
        htmlFor="task-status-note"
        description={
          requireNoteForCompletion
            ? "برای تکمیل یا بستن این نوع وظیفه، ثبت دلیل الزامی است."
            : "توضیح کوتاه درباره تغییر وضعیت (اختیاری)"
        }
      >
        <Textarea
          id="task-status-note"
          name="note"
          rows={3}
          maxLength={2000}
          required={requireNoteForCompletion}
          placeholder={
            requireNoteForCompletion
              ? "دلیل تکمیل یا نتیجه بررسی را بنویسید."
              : "توضیح کوتاه درباره تغییر وضعیت (اختیاری)"
          }
        />
      </FormField>

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت تغییر وضعیت
      </Button>
    </form>
  )
}

export function TaskStartForm({
  taskId,
  label = "شروع و بر عهده گرفتن",
}: {
  taskId: number
  label?: string
}) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(startTaskAction, initial)

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="taskId" value={taskId} />
      <Feedback state={state} />
      <Button type="submit" disabled={isPending} loading={isPending}>
        {label}
      </Button>
    </form>
  )
}

export function TaskReleaseForm({ taskId }: { taskId: number }) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(releaseTaskAction, initial)

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="taskId" value={taskId} />
      <Feedback state={state} />
      <FormField label="دلیل لغو مسئولیت (اختیاری)" htmlFor="release-note">
        <Textarea
          id="release-note"
          name="note"
          rows={2}
          maxLength={2000}
          placeholder="مثلاً: نیاز به بازتخصیص به همکار شیفت بعد"
        />
      </FormField>
      <Button type="submit" variant="outline" disabled={isPending} loading={isPending}>
        لغو مسئولیت من
      </Button>
    </form>
  )
}

export function TaskReopenForm({ taskId }: { taskId: number }) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(reopenTaskAction, initial)

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="taskId" value={taskId} />
      <Feedback state={state} />
      <FormField
        label="دلیل بازگشایی"
        htmlFor="reopen-note"
        description="بازگشایی وظیفه تکمیل‌شده فقط با ثبت دلیل انجام می‌شود و اطلاعات تکمیل قبلی در تاریخچه حفظ می‌شود."
      >
        <Textarea
          id="reopen-note"
          name="note"
          rows={3}
          maxLength={2000}
          required
          placeholder="دلیل نیاز به ادامه کار چیست؟"
        />
      </FormField>
      <Button type="submit" variant="outline" disabled={isPending} loading={isPending}>
        بازگشایی وظیفه
      </Button>
    </form>
  )
}

export function TaskAssignForm({
  taskId,
  staff,
  roles,
  requiredPermissions = [],
}: {
  taskId: number
  staff: Array<{ id: number; name: string; email: string }>
  roles: Array<{ id: number; key: string; name: string }>
  /** Execution permissions the assignee must hold for this task type. */
  requiredPermissions?: string[]
}) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(
    assignTaskAction,
    initial
  )

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="taskId" value={taskId} />

      <Feedback state={state} />

      <FormField
        label="کارمند مسئول"
        htmlFor="assignedUserId"
        description="برای تخصیص به نقش، این گزینه را خالی بگذارید."
      >
        <Select id="assignedUserId" name="assignedUserId" defaultValue="">
          <option value="">— بدون کاربر مشخص —</option>
          {staff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name} ({member.email})
            </option>
          ))}
        </Select>
      </FormField>

      <FormField
        label="نقش مسئول"
        htmlFor="assignedRoleId"
        description="تخصیص نقش باعث می‌شود همه اعضای فعال آن نقش وظیفه را ببینند."
      >
        <Select id="assignedRoleId" name="assignedRoleId" defaultValue="">
          <option value="">— بدون نقش —</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField label="یادداشت تخصیص" htmlFor="assign-note">
        <Textarea
          id="assign-note"
          name="note"
          rows={2}
          maxLength={2000}
          placeholder="دلیل یا توضیح تخصیص (برای تغییر وظیفه تحت مسئولیت مدیر الزامی است)"
        />
      </FormField>

      <p className="text-[11px] leading-5 text-muted-foreground">
        خالی گذاشتن هر دو گزینه، مسئول وظیفه را برمی‌دارد و نیازمند دسترسی
        «برداشتن مسئول» است.
      </p>

      {requiredPermissions.length > 0 && (
        <p className="rounded-xl border border-border bg-muted/50 p-3 text-[11px] leading-6 text-muted-foreground">
          فهرست بالا فقط شامل کارکنان و نقش‌هایی است که دسترسی اجرای این نوع
          وظیفه را دارند: {requiredPermissions.join("، ")}
        </p>
      )}

      <Button type="submit" disabled={isPending} loading={isPending}>
        ثبت تخصیص
      </Button>
    </form>
  )
}

export function TaskNoteForm({ taskId }: { taskId: number }) {
  const router = useRouter()
  const [state, action, isPending] = useActionState(addTaskNoteAction, initial)

  useEffect(() => {
    if (state.success) router.refresh()
  }, [state, router])

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="taskId" value={taskId} />

      <Feedback state={state} />

      <FormField label="یادداشت جدید" htmlFor="task-note">
        <Textarea
          id="task-note"
          name="note"
          rows={3}
          maxLength={2000}
          required
          placeholder="جزئیات پیشرفت یا نتیجه پیگیری را ثبت کنید."
        />
      </FormField>

      <Button type="submit" variant="outline" disabled={isPending} loading={isPending}>
        افزودن یادداشت
      </Button>
    </form>
  )
}
