import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, Mail, MessageSquare, Phone } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import MessageMetaControls from "@/app/feature/message/components/MessageMetaControls"
import MessageReplyForm from "@/app/feature/message/components/MessageReplyForm"
import {
  getAdminMessageDetail,
  getMessageAssignees,
} from "@/app/feature/message/service"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function AdminMessageDetailPage({ params }: PageProps) {
  const user = await requirePermission("messages.view")
  const canManage = hasPermission(user, "messages.manage")
  await assertModuleEnabled("messages")

  const { id } = await params
  const detail = await getAdminMessageDetail(Number(id))

  if (!detail) notFound()

  const assignees = await getMessageAssignees()
  const { message, replies } = detail

  return (
    <div className="space-y-6">
      <PageHeader
        title={message.subject}
        description={`${message.name} — ${formatJalaliDateTime(message.createdAt)}`}
        actions={
          <Link
            href="/admin/messages"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            بازگشت
            <ArrowRight size={15} />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Mail size={14} />
                <span dir="ltr">{message.email}</span>
              </span>
              {message.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone size={14} />
                  <span dir="ltr">{message.phone}</span>
                </span>
              )}
            </div>

            <p className="mt-4 whitespace-pre-wrap rounded-xl bg-muted/40 p-4 text-sm leading-7 text-foreground">
              {message.message}
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <MessageSquare size={17} className="text-primary" />
              <h2 className="font-bold text-foreground">
                تاریخچه پاسخ‌ها ({formatNumber(replies.length)})
              </h2>
            </div>

            <ol className="mt-4 space-y-3">
              {replies.length === 0 && (
                <li className="text-xs text-muted-foreground">
                  هنوز پاسخی ثبت نشده است.
                </li>
              )}

              {replies.map((reply) => (
                <li
                  key={reply.id}
                  className="rounded-xl border border-border bg-muted/30 p-3"
                >
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="font-bold text-foreground">
                      {reply.isStaff
                        ? `کارمند — ${reply.authorName ?? "نامشخص"}`
                        : reply.authorName ?? "مشتری"}
                    </span>
                    <span>{formatJalaliDateTime(reply.createdAt)}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-foreground">
                    {reply.body}
                  </p>
                </li>
              ))}
            </ol>

            {canManage && (
              <div className="mt-5 border-t border-border pt-4">
                <MessageReplyForm id={message.id} />
              </div>
            )}
          </section>
        </div>

        {canManage && (
          <aside className="space-y-6">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-bold text-foreground">مدیریت پیام</h2>
              <div className="mt-4">
                <MessageMetaControls
                  id={message.id}
                  status={message.status}
                  assignedTo={message.assignedTo}
                  assignees={assignees}
                />
              </div>
            </section>
          </aside>
        )}
      </div>
    </div>
  )
}
