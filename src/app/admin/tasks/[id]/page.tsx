import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  ClipboardList,
  Clock,
  History,
  User,
} from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { requirePermission } from "@/app/feature/auth/auth"
import {
  TaskAssignForm,
  TaskNoteForm,
  TaskStatusForm,
} from "@/app/feature/tasks/components/TaskControls"
import {
  getTaskAssignmentOptions,
  getTaskDetail,
} from "@/app/feature/tasks/service"
import {
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_TRANSITIONS,
  taskTypeLabel,
  type TaskPriority,
} from "@/app/feature/tasks/types"
import { formatJalaliDateTime } from "@/lib/format"

export const dynamic = "force-dynamic"

function relatedHref(type: string | null, id: number | null): string | null {
  if (!type || !id) return null
  if (type === "order") return `/admin/orders/${id}`
  if (type === "product") return `/admin/inventory/${id}`
  if (type === "payment") return `/admin/payments/${id}`
  return null
}

export default async function AdminTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("tasks.view")
  const { id } = await params
  const taskId = Number(id)

  const task = await getTaskDetail(user, taskId)
  if (!task) notFound()

  const canManage =
    user.isSuperAdmin || user.permissions.includes("tasks.manage")
  const canAssign =
    user.isSuperAdmin || user.permissions.includes("tasks.assign")
  const options = canAssign
    ? await getTaskAssignmentOptions(user)
    : { staff: [], roles: [] }

  const statusMeta = TASK_STATUS_META[task.status]
  const priority = TASK_PRIORITY_META[task.priority as TaskPriority]
  const href = relatedHref(task.relatedType, task.relatedId)
  const isOpen = !["completed", "cancelled"].includes(task.status)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/admin/tasks"
          className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-hover"
        >
          <ArrowRight size={14} />
          وظایف
        </Link>
        <span>/</span>
        <span>#{task.id}</span>
      </div>

      <PageHeader
        title={task.title}
        description={`${taskTypeLabel(task.type)} — ایجادشده در ${formatJalaliDateTime(task.createdAt)}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/tasks">بازگشت به فهرست</Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${statusMeta.badge}`}>
          {statusMeta.label}
        </span>
        <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${priority.badge}`}>
          اولویت {priority.label}
        </span>
        {task.isOverdue && (
          <span className="rounded-lg bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger-strong">
            دارای تأخیر
          </span>
        )}
        <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
          {taskTypeLabel(task.type)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-foreground">جزئیات وظیفه</h2>

            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              {task.description ?? "توضیحی برای این وظیفه ثبت نشده است."}
            </p>

            {task.notes && (
              <div className="mt-4 rounded-xl border border-border bg-muted/60 p-4 text-sm leading-7 text-foreground">
                {task.notes}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-3 text-xs text-muted-foreground sm:grid-cols-2">
              <p className="flex items-center gap-2">
                <User size={14} />
                مسئول:{" "}
                <span className="font-semibold text-foreground">
                  {task.assignedUserName ??
                    (task.assignedRoleName
                      ? `نقش ${task.assignedRoleName}`
                      : "بدون مسئول")}
                </span>
              </p>

              {task.dueDate && (
                <p className="flex items-center gap-2">
                  <Clock size={14} />
                  مهلت:{" "}
                  <span className="font-semibold text-foreground">
                    {formatJalaliDateTime(task.dueDate)}
                  </span>
                </p>
              )}

              {href && (
                <Link
                  href={href}
                  className="font-semibold text-primary hover:text-primary-hover"
                >
                  مشاهده {task.relatedType === "order" ? "سفارش" : "موجودیت"} مرتبط
                </Link>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <History size={18} />
              تاریخچه وظیفه
            </h2>

            <ol className="mt-4 space-y-3">
              {task.history.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-border bg-muted/40 p-3 text-xs leading-6"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {item.eventType === "created"
                        ? "ایجاد وظیفه"
                        : item.eventType === "completed"
                          ? "تکمیل وظیفه"
                          : item.eventType === "cancelled"
                            ? "لغو وظیفه"
                            : item.eventType === "reassigned"
                              ? "تغییر مسئول"
                              : item.eventType === "note_added"
                                ? "یادداشت"
                                : "تغییر وضعیت"}
                    </span>

                    {item.fromStatus && item.toStatus && (
                      <span className="text-muted-foreground">
                        {TASK_STATUS_META[item.fromStatus].label} →{" "}
                        {TASK_STATUS_META[item.toStatus].label}
                      </span>
                    )}

                    <span className="text-[10px] text-muted-foreground">
                      {formatJalaliDateTime(item.createdAt)}
                    </span>
                  </div>

                  {item.actorName && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      توسط {item.actorName}
                    </p>
                  )}

                  {item.note && (
                    <p className="mt-1 text-muted-foreground">{item.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          {canManage && isOpen && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">تغییر وضعیت</h2>
              <div className="mt-4">
                <TaskStatusForm
                  taskId={task.id}
                  allowedStatuses={TASK_TRANSITIONS[task.status]}
                />
              </div>
            </section>
          )}

          {canManage && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">افزودن یادداشت</h2>
              <div className="mt-4">
                <TaskNoteForm taskId={task.id} />
              </div>
            </section>
          )}

          {canAssign && isOpen && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <ClipboardList size={18} />
                تخصیص مجدد
              </h2>
              <div className="mt-4">
                <TaskAssignForm
                  taskId={task.id}
                  staff={options.staff}
                  roles={options.roles}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
