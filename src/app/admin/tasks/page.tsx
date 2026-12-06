import Link from "next/link"
import { redirect } from "next/navigation"

import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  Play,
  Search,
  User,
  XCircle,
} from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import {
  quickTaskReleaseFormAction,
  quickTaskStartFormAction,
  quickTaskStatusFormAction,
} from "@/app/feature/tasks/actions/update"
import { getTaskCompletionPolicy } from "@/app/feature/tasks/policy"
import { taskListQuerySchema } from "@/app/feature/tasks/schema"
import { getTaskCounts, getTasks } from "@/app/feature/tasks/service"
import {
  OPEN_TASK_STATUSES,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  TASK_STATUSES,
  TASK_TYPE_LABELS,
  taskTypeLabel,
  type TaskPriority,
} from "@/app/feature/tasks/types"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function relatedHref(type: string | null, id: number | null): string | null {
  if (!type || !id) return null
  if (type === "order") return `/admin/orders/${id}`
  if (type === "product") return `/admin/inventory/${id}`
  if (type === "product_variant") return `/admin/inventory/variants/${id}`
  if (type === "payment") return `/admin/payments/${id}`
  if (type === "fulfillment") return `/admin/fulfillment/${id}`
  return null
}

function buildQueryString(query: {
  status: string
  type?: string
  types?: string
  priority?: string
  search?: string
}): string {
  const params = new URLSearchParams()
  params.set("status", query.status)
  if (query.types) params.set("types", query.types)
  if (query.type && query.type !== "all") params.set("type", query.type)
  if (query.priority && query.priority !== "all") {
    params.set("priority", query.priority)
  }
  if (query.search) params.set("search", query.search)
  return `/admin/tasks?${params.toString()}`
}

export default async function AdminTasksPage({ searchParams }: PageProps) {
  const user = await requirePermission("tasks.view")
  const params = await searchParams

  const statusParam = first(params.status)

  /*
   * The default view is "open tasks". Redirecting makes the URL describe the
   * data on screen and keeps pagination/bookmarks unambiguous.
   */
  if (!statusParam) {
    redirect(
      buildQueryString({
        status: "open",
        type: first(params.type),
        types: first(params.types),
        priority: first(params.priority),
        search: first(params.search),
      })
    )
  }

  const rawQuery = {
    status: statusParam,
    type: first(params.type),
    types: first(params.types),
    priority: first(params.priority),
    search: first(params.search),
    page: first(params.page),
  }

  const parsed = taskListQuerySchema.safeParse(rawQuery)

  if (!parsed.success) {
    redirect(buildQueryString({ status: "open" }))
  }

  const query = {
    ...parsed.data,
    types: parsed.data.types
      ? parsed.data.types
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : undefined,
  }

  const [result, counts] = await Promise.all([
    getTasks(user, query),
    getTaskCounts(user),
  ])

  const canManage = hasPermission(user, "tasks.manage")
  const canReleaseOther =
    hasPermission(user, "tasks.manage_all") ||
    hasPermission(user, "tasks.unassign")
  const notice = first(params.notice)
  const noticeType = first(params.noticeType)

  const redirectTo = buildQueryString({
    status: query.status,
    type: query.type,
    types: parsed.data.types,
    priority: query.priority,
    search: query.search,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="وظایف عملیاتی"
        description={`${formatNumber(counts.open)} وظیفه باز، ${formatNumber(counts.inProgress)} در حال انجام و ${formatNumber(counts.overdue)} مورد دارای تأخیر. وظایف بر اساس تخصیص کاربر یا نقش نمایش داده می‌شوند.`}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="text-xs text-muted-foreground">وظایف باز</p>
          <p className="mt-2 text-2xl font-bold text-foreground">
            {formatNumber(counts.open)}
          </p>
        </div>
        <div className="rounded-2xl border border-info/20 bg-info-soft p-4 shadow-sm">
          <p className="text-xs text-info-strong">در حال انجام</p>
          <p className="mt-2 text-2xl font-bold text-info-strong">
            {formatNumber(counts.inProgress)}
          </p>
        </div>
        <div className="rounded-2xl border border-danger/20 bg-danger-soft p-4 shadow-sm">
          <p className="text-xs text-danger-strong">دارای تأخیر</p>
          <p className="mt-2 text-2xl font-bold text-danger-strong">
            {formatNumber(counts.overdue)}
          </p>
        </div>
        <div className="rounded-2xl border border-success/20 bg-success-soft p-4 shadow-sm">
          <p className="text-xs text-success-strong">تکمیل‌شده</p>
          <p className="mt-2 text-2xl font-bold text-success-strong">
            {formatNumber(counts.completed)}
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl border p-4 text-sm leading-7 ${
            noticeType === "error"
              ? "border-danger/25 bg-danger-soft text-danger-strong"
              : "border-success/25 bg-success-soft text-success-strong"
          }`}
        >
          {notice}
        </div>
      )}

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-5"
      >
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <label htmlFor="search" className="sr-only">
            جستجوی وظیفه
          </label>
          <Input
            id="search"
            name="search"
            defaultValue={query.search ?? ""}
            placeholder="عنوان یا توضیح وظیفه"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>
          <Select id="status" name="status" defaultValue={query.status}>
            <option value="open">همه وظایف باز</option>
            <option value="all">همه وضعیت‌ها</option>
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TASK_STATUS_META[status].label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="priority" className="sr-only">
            اولویت
          </label>
          <Select
            id="priority"
            name="priority"
            defaultValue={query.priority ?? "all"}
          >
            <option value="all">همه اولویت‌ها</option>
            <option value="urgent">فوری</option>
            <option value="high">بالا</option>
            <option value="normal">معمولی</option>
            <option value="low">کم</option>
          </Select>
        </div>

        <div>
          <label htmlFor="type" className="sr-only">
            نوع وظیفه
          </label>
          <Select id="type" name="type" defaultValue={query.type ?? "all"}>
            <option value="all">همه انواع وظیفه</option>
            {Object.entries(TASK_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex gap-2">
          <Button type="submit" variant="outline" className="flex-1">
            اعمال
          </Button>
          <Button asChild variant="ghost">
            <Link href="/admin/tasks?status=open">پاک کردن</Link>
          </Button>
        </div>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={24} />}
          title="وظیفه‌ای یافت نشد"
          description="با فیلترهای انتخاب‌شده وظیفه‌ای وجود ندارد. وظایف جدید به‌صورت خودکار از رویدادهای فروشگاه ساخته می‌شوند."
        />
      ) : (
        <div className="space-y-3">
          {result.items.map((task) => {
            const statusMeta = TASK_STATUS_META[task.status]
            const priority =
              TASK_PRIORITY_META[task.priority as TaskPriority]
            const href = relatedHref(task.relatedType, task.relatedId)
            const isOpen = OPEN_TASK_STATUSES.includes(task.status)
            const isAssignedToMe = task.assignedUserId === user.id
            const canRelease =
              isAssignedToMe && (canManage || canReleaseOther)
            const completionMode =
              task.completionSource === "automatic" ? "خودکار" : "دستی"
            const completionPolicy = getTaskCompletionPolicy({
              type: task.type,
              relatedType: task.relatedType,
            })

            return (
              <article
                key={task.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
                      <Link
                        href={`/admin/tasks/${task.id}`}
                        className="font-bold text-foreground hover:text-primary"
                      >
                        {task.title}
                      </Link>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${priority.badge}`}
                      >
                        {priority.label}
                      </span>
                      <span className="rounded-lg bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {taskTypeLabel(task.type)}
                      </span>
                      {task.isOverdue && (
                        <span className="rounded-lg bg-danger-soft px-2 py-0.5 text-[10px] font-semibold text-danger-strong">
                          دارای تأخیر
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-2 line-clamp-2 text-sm leading-7 text-muted-foreground">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User size={13} />
                        {task.assignedUserName ??
                          (task.assignedRoleName
                            ? `نقش ${task.assignedRoleName}`
                            : "بدون مسئول")}
                      </span>

                      {task.dueDate && (
                        <span className="flex items-center gap-1">
                          <Clock size={13} />
                          مهلت: {formatJalaliDateTime(task.dueDate)}
                        </span>
                      )}

                      {href && (
                        <Link
                          href={href}
                          className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-hover"
                        >
                          مشاهده موجودیت مرتبط
                          <ArrowLeft size={12} />
                        </Link>
                      )}
                    </div>

                    {task.status === "completed" && task.completedAt && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-success/20 bg-success-soft p-3 text-[11px] leading-6 text-success-strong">
                        <CheckCircle2 size={15} />
                        <span className="font-semibold">
                          تکمیل‌شده در {formatJalaliDateTime(task.completedAt)}
                        </span>
                        {task.completedByName && (
                          <span>توسط {task.completedByName}</span>
                        )}
                        <span className="rounded-lg bg-success-soft px-2 py-0.5 font-semibold">
                          {completionMode}
                        </span>
                        {task.completionReason && (
                          <span className="text-success-strong/90">
                            دلیل: {task.completionReason}
                          </span>
                        )}
                      </div>
                    )}

                    {task.status === "cancelled" && task.cancelledAt && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/50 p-3 text-[11px] leading-6 text-muted-foreground">
                        <XCircle size={15} />
                        <span className="font-semibold">
                          لغوشده در {formatJalaliDateTime(task.cancelledAt)}
                        </span>
                        {task.cancelledByName && (
                          <span>توسط {task.cancelledByName}</span>
                        )}
                        {task.completionReason && (
                          <span>دلیل: {task.completionReason}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isOpen && (
                      <>
                        {canManage &&
                          (task.status === "pending" ||
                            task.status === "waiting") && (
                          <form action={quickTaskStartFormAction}>
                            <input
                              type="hidden"
                              name="taskId"
                              value={task.id}
                            />
                            <input
                              type="hidden"
                              name="redirectTo"
                              value={redirectTo}
                            />
                            <Button type="submit" size="sm" variant="outline">
                              <Play size={14} />
                              شروع
                            </Button>
                          </form>
                        )}

                        {canRelease && (
                          <form action={quickTaskReleaseFormAction}>
                            <input
                              type="hidden"
                              name="taskId"
                              value={task.id}
                            />
                            <input
                              type="hidden"
                              name="redirectTo"
                              value={redirectTo}
                            />
                            <Button type="submit" size="sm" variant="ghost">
                              <LogOut size={14} />
                              لغو مسئولیت من
                            </Button>
                          </form>
                        )}

                        {canManage && completionPolicy.mode === "manual" && (
                          <form action={quickTaskStatusFormAction}>
                            <input
                              type="hidden"
                              name="taskId"
                              value={task.id}
                            />
                            <input
                              type="hidden"
                              name="status"
                              value="completed"
                            />
                            <input
                              type="hidden"
                              name="redirectTo"
                              value={redirectTo}
                            />
                            <Button type="submit" size="sm" variant="secondary">
                              <CheckCircle2 size={14} />
                              تکمیل مدیر
                            </Button>
                          </form>
                        )}

                        {canManage && (
                        <form action={quickTaskStatusFormAction}>
                          <input type="hidden" name="taskId" value={task.id} />
                          <input
                            type="hidden"
                            name="status"
                            value="cancelled"
                          />
                          <input
                            type="hidden"
                            name="redirectTo"
                            value={redirectTo}
                          />
                          <Button type="submit" size="sm" variant="ghost">
                            <XCircle size={14} />
                            لغو
                          </Button>
                        </form>
                        )}
                      </>
                    )}

                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/admin/tasks/${task.id}`}>
                        جزئیات
                        <ArrowLeft size={14} />
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}

          <div className="rounded-2xl border border-border bg-card p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/tasks"
              query={{
                status: query.status,
                type: query.type && query.type !== "all" ? query.type : undefined,
                types: parsed.data.types,
                priority:
                  query.priority && query.priority !== "all"
                    ? query.priority
                    : undefined,
                search: query.search || undefined,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
