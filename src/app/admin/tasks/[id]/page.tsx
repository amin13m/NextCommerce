import Link from "next/link"
import { notFound } from "next/navigation"

import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  LogOut,
  Play,
  RotateCcw,
  User,
  XCircle,
} from "lucide-react"

import { Button } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { getFulfillmentFormOptions } from "@/app/feature/fulfillment/service"
import {
  getPendingReceiptsForEntityRepository,
  getPendingReceiptsForVariantRepository,
} from "@/app/feature/inventory/operations-repository"
import { getLatestPaymentForOrderRepository } from "@/app/feature/payment/repository"
import { TaskBusinessForm } from "@/app/feature/tasks/components/TaskBusinessForm"
import {
  TaskAssignForm,
  TaskNoteForm,
  TaskReleaseForm,
  TaskReopenForm,
  TaskStartForm,
  TaskStatusForm,
} from "@/app/feature/tasks/components/TaskControls"
import {
  canExecuteTask,
  canOverrideCompletion,
  canReopenTasks,
  getTaskCompletionPolicy,
} from "@/app/feature/tasks/policy"
import {
  getTaskAssignmentOptions,
  getTaskDetail,
  getTaskTransitionsForUser,
} from "@/app/feature/tasks/service"
import {
  OPEN_TASK_STATUSES,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  taskTypeLabel,
  type TaskPriority,
} from "@/app/feature/tasks/types"
import { formatJalaliDateTime } from "@/lib/format"

export const dynamic = "force-dynamic"

function relatedHref(type: string | null, id: number | null): string | null {
  if (!type || !id) return null
  if (type === "order") return `/admin/orders/${id}`
  if (type === "product") return `/admin/inventory/${id}`
  if (type === "product_variant") return `/admin/inventory/variants/${id}`
  if (type === "payment") return `/admin/payments/${id}`
  if (type === "fulfillment") return `/admin/fulfillment/${id}`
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

  if (!Number.isInteger(taskId) || taskId <= 0) notFound()

  const task = await getTaskDetail(user, taskId)
  if (!task) notFound()

  const canManage = hasPermission(user, "tasks.manage")
  const canManageAll = canOverrideCompletion(user)
  const canReopen = canReopenTasks(user)
  const canAssign =
    hasPermission(user, "tasks.manage_all") ||
    hasPermission(user, "tasks.assign") ||
    hasPermission(user, "tasks.reassign") ||
    hasPermission(user, "tasks.unassign")

  const isOpen = OPEN_TASK_STATUSES.includes(task.status)
  const isAssignedToMe = task.assignedUserId === user.id
  const canTakeOver = canManageAll || hasPermission(user, "tasks.reassign")
  const canReleaseOther = canManageAll || hasPermission(user, "tasks.unassign")

  const options = canAssign
    ? await getTaskAssignmentOptions(user, task)
    : { staff: [], roles: [], requiredPermissions: [] as string[] }

  const statusMeta = TASK_STATUS_META[task.status]
  const priority = TASK_PRIORITY_META[task.priority as TaskPriority]
  const href = relatedHref(task.relatedType, task.relatedId)
  const policy = getTaskCompletionPolicy({
    type: task.type,
    relatedType: task.relatedType,
  })
  const allowedStatuses = getTaskTransitionsForUser(user, task)
  const requireNoteForCompletion =
    policy.requiresReason === true ||
    policy.mode === "business" ||
    task.status === "completed"

  const completionMode =
    task.completionSource === "automatic" ? "خودکار" : "دستی"

  const canRunBusiness = isOpen && canExecuteTask(task, user)

  const couriers =
    task.type === "courier_assignment" && canRunBusiness
      ? (await getFulfillmentFormOptions()).couriers
      : []

  let pendingReceipts: Array<{
    id: number
    quantity: number
    reference: string | null
    warehouseName: string
    createdAt: Date
  }> = []

  if (
    canRunBusiness &&
    isOpen &&
    (task.type === "inventory_receive" || task.type === "inventory_receipt") &&
    task.relatedId
  ) {
    if (task.relatedType === "product") {
      pendingReceipts = await getPendingReceiptsForEntityRepository({
        productId: task.relatedId,
        variantId: null,
      })
    } else if (task.relatedType === "product_variant") {
      pendingReceipts = await getPendingReceiptsForVariantRepository(
        task.relatedId
      )
    }
  }

  let paymentId: number | null = null
  if (canRunBusiness && task.type === "cod_collection" && task.relatedId) {
    if (task.relatedType === "payment") {
      paymentId = task.relatedId
    } else if (task.relatedType === "order") {
      const payment = await getLatestPaymentForOrderRepository(task.relatedId)
      paymentId = payment?.id ?? null
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/admin/tasks?status=open"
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
            <Link href="/admin/tasks?status=open">بازگشت به فهرست</Link>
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
        {task.completionSource && (
          <span className="rounded-lg bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            تکمیل {completionMode}
          </span>
        )}
      </div>

      {task.status === "completed" && task.completedAt && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-success/25 bg-success-soft p-4 text-xs leading-6 text-success-strong">
          <CheckCircle2 size={18} />
          <span className="font-bold">
            تکمیل‌شده در {formatJalaliDateTime(task.completedAt)}
          </span>
          {task.completedByName && <span>توسط {task.completedByName}</span>}
          <span className="rounded-lg bg-success-soft px-2 py-0.5 font-semibold">
            {completionMode}
          </span>
          {task.completionReason && (
            <span>دلیل: {task.completionReason}</span>
          )}
        </div>
      )}

      {task.status === "cancelled" && task.cancelledAt && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/50 p-4 text-xs leading-6 text-muted-foreground">
          <XCircle size={18} />
          <span className="font-bold">
            لغوشده در {formatJalaliDateTime(task.cancelledAt)}
          </span>
          {task.cancelledByName && <span>توسط {task.cancelledByName}</span>}
          {task.completionReason && (
            <span>دلیل: {task.completionReason}</span>
          )}
        </div>
      )}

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
                  مشاهده موجودیت مرتبط
                </Link>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3 text-[11px] leading-6 text-muted-foreground">
              <span className="font-semibold text-foreground">شرط تکمیل: </span>
              {policy.description}
            </div>
          </section>

          {canRunBusiness && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <ClipboardList size={18} />
                عملیات مرتبط با وظیفه
              </h2>
              <div className="mt-4">
                <TaskBusinessForm
                  taskId={task.id}
                  type={task.type}
                  relatedType={task.relatedType}
                  paymentId={paymentId}
                  pendingReceipts={pendingReceipts}
                  couriers={couriers}
                />
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <History size={18} />
              تاریخچه وظیفه
            </h2>

            {task.history.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                تاریخچه‌ای برای این وظیفه ثبت نشده است.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {task.history.map((item) => {
                  const metadata = item.metadata
                  const source =
                    metadata && metadata.source === "automatic"
                      ? "خودکار"
                      : metadata && metadata.source === "manual"
                        ? "دستی"
                        : null
                  const rule =
                    metadata && typeof metadata.rule === "string"
                      ? metadata.rule
                      : null

                  return (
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
                                  : item.eventType === "claimed"
                                    ? "بر عهده گرفتن"
                                    : item.eventType === "started"
                                      ? "شروع وظیفه"
                                      : item.eventType === "released"
                                        ? "لغو مسئولیت"
                                        : item.eventType === "reopened"
                                          ? "بازگشایی وظیفه"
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

                        {source && (
                          <span className="rounded-lg bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {source}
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

                      {(item.fromUserName || item.toUserName) && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          مسئول: {item.fromUserName ?? "بدون مسئول"} →{" "}
                          {item.toUserName ?? "بدون مسئول"}
                        </p>
                      )}

                      {item.fromRoleName || item.toRoleName ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          نقش: {item.fromRoleName ?? "بدون نقش"} →{" "}
                          {item.toRoleName ?? "بدون نقش"}
                        </p>
                      ) : null}

                      {item.note && (
                        <p className="mt-1 text-muted-foreground">{item.note}</p>
                      )}

                      {rule && (
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                          {rule}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {isOpen && canManage && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <Play size={18} />
                شروع و بر عهده گرفتن
              </h2>
              <p className="mt-2 text-[11px] leading-6 text-muted-foreground">
                شروع وظیفه آن را به شما تخصیص می‌دهد و وضعیت را «در حال انجام»
                می‌کند. اگر وظیفه به نقش شما تخصیص یافته باشد، نقش برای پیگیری
                سازمانی حفظ می‌شود.
              </p>
              <div className="mt-4">
                {task.assignedUserId !== null &&
                task.assignedUserId !== user.id &&
                !canTakeOver ? (
                  <p className="rounded-xl border border-border bg-muted/50 p-3 text-[11px] leading-6 text-muted-foreground">
                    این وظیفه به کاربر دیگری تخصیص یافته است و برای بر عهده
                    گرفتن آن به مجوز تغییر مسئول نیاز دارید.
                  </p>
                ) : (
                  <TaskStartForm
                    taskId={task.id}
                    label={
                      task.assignedUserId === user.id &&
                      task.status === "in_progress"
                        ? "ادامه کار روی وظیفه"
                        : "شروع و بر عهده گرفتن"
                    }
                  />
                )}
              </div>
            </section>
          )}

          {isOpen &&
            task.assignedUserId !== null &&
            (canReleaseOther || (isAssignedToMe && canManage)) && (
              <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-foreground">
                  <LogOut size={18} />
                  لغو مسئولیت
                </h2>
                <div className="mt-4">
                  <TaskReleaseForm taskId={task.id} />
                </div>
              </section>
            )}

          {isOpen && canManage && allowedStatuses.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">تغییر وضعیت</h2>
              <div className="mt-4">
                <TaskStatusForm
                  taskId={task.id}
                  allowedStatuses={allowedStatuses}
                  requireNoteForCompletion={requireNoteForCompletion}
                />
              </div>
            </section>
          )}

          {task.status === "completed" && canReopen && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <RotateCcw size={18} />
                بازگشایی وظیفه
              </h2>
              <p className="mt-2 text-[11px] leading-6 text-muted-foreground">
                بازگشایی وظیفه اطلاعات تکمیل قبلی را حذف نمی‌کند و در تاریخچه
                ثبت می‌شود.
              </p>
              <div className="mt-4">
                <TaskReopenForm taskId={task.id} />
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
                  requiredPermissions={options.requiredPermissions}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
