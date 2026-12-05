import { eq } from "drizzle-orm"

import { db } from "@/db"
import { adminLogs, roles } from "@/db/schema"

import { createNotification } from "../notifications/service"
import {
  addMessageReplyRepository,
  createContactMessageRepository,
  getMessageByIdRepository,
  getMessagesRepository,
  getMessageStaffRepository,
  updateMessageMetaRepository,
} from "./repository"
import type {
  AdminMessageListItem,
  MessageDetail,
  MessageListQuery,
  MessageListResult,
  MessageMutationResult,
  MessageStatus,
} from "./types"

const STATUSES: MessageStatus[] = ["new", "open", "replied", "closed"]

async function notifySuperAdmins(title: string, body: string, id: number) {
  const role = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.isSuperAdmin, true))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  await createNotification({
    roleId: role?.id ?? null,
    type: "support",
    title,
    body,
    priority: "normal",
    entityType: "contact_message",
    entityId: id,
    href: `/admin/messages/${id}`,
    dedupeKey: `contact-message-${id}`,
  })
}

export async function getAdminMessages(
  query: MessageListQuery
): Promise<MessageListResult> {
  const { rows, total, page, pageSize, counts } =
    await getMessagesRepository(query)

  return {
    items: rows as AdminMessageListItem[],
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
    counts,
  }
}

export async function getAdminMessageDetail(
  id: number
): Promise<MessageDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null

  const result = await getMessageByIdRepository(id)

  return result as MessageDetail | null
}

export async function getMessageAssignees() {
  return getMessageStaffRepository()
}

export async function updateMessageMetaService(
  id: number,
  input: { status?: string; assignedTo?: number | null },
  adminId: number
): Promise<MessageMutationResult> {
  const existing = await getMessageByIdRepository(id)

  if (!existing) {
    return { success: false, message: "پیام پیدا نشد." }
  }

  const status = input.status as MessageStatus | undefined

  if (status && !STATUSES.includes(status)) {
    return { success: false, message: "وضعیت انتخاب‌شده معتبر نیست." }
  }

  const assignedTo =
    input.assignedTo === undefined
      ? undefined
      : input.assignedTo === null
        ? null
        : Number(input.assignedTo)

  if (assignedTo !== undefined && assignedTo !== null) {
    if (!Number.isInteger(assignedTo) || assignedTo <= 0) {
      return { success: false, message: "مسئول انتخاب‌شده معتبر نیست." }
    }

    const staff = await getMessageStaffRepository()
    if (!staff.some((member) => member.id === assignedTo)) {
      return { success: false, message: "کارمند انتخاب‌شده معتبر نیست." }
    }
  }

  const updated = await updateMessageMetaRepository(id, {
    ...(status ? { status } : {}),
    ...(assignedTo !== undefined ? { assignedTo } : {}),
  })

  if (!updated) {
    return { success: false, message: "پیام پیدا نشد." }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: "MESSAGE_UPDATED",
      entity: "contact_message",
      entityId: id,
      description: `وضعیت/مسئول پیام #${id} به‌روزرسانی شد.`,
      metadata: JSON.stringify({
        before: {
          status: existing.message.status,
          assignedTo: existing.message.assignedTo,
        },
        after: { status, assignedTo },
      }),
    })
    .run()

  return { success: true, message: "پیام به‌روزرسانی شد." }
}

export async function replyToMessageService(
  id: number,
  body: string,
  adminId: number
): Promise<MessageMutationResult> {
  const trimmed = String(body ?? "").trim()

  if (!trimmed) {
    return { success: false, message: "متن پاسخ را وارد کنید." }
  }

  if (trimmed.length > 4000) {
    return { success: false, message: "پاسخ بیش از حد طولانی است." }
  }

  const existing = await getMessageByIdRepository(id)

  if (!existing) {
    return { success: false, message: "پیام پیدا نشد." }
  }

  const created = await addMessageReplyRepository(id, adminId, trimmed)

  db.insert(adminLogs)
    .values({
      adminId,
      action: "MESSAGE_REPLIED",
      entity: "contact_message",
      entityId: id,
      description: `پاسخ به پیام پشتیبانی #${id} ثبت شد.`,
      metadata: JSON.stringify({ replyId: created.id }),
    })
    .run()

  return { success: true, message: "پاسخ ثبت شد." }
}

export async function createContactMessageService(input: {
  userId: number | null
  name: string
  email: string
  phone?: string | null
  subject: string
  message: string
}): Promise<MessageMutationResult> {
  const name = String(input.name ?? "").trim()
  const email = String(input.email ?? "").trim().toLowerCase()
  const subject = String(input.subject ?? "").trim()
  const body = String(input.message ?? "").trim()
  const phone = String(input.phone ?? "").trim() || null

  if (name.length < 2) {
    return { success: false, message: "نام خود را وارد کنید." }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "ایمیل واردشده معتبر نیست." }
  }

  if (subject.length < 3) {
    return { success: false, message: "موضوع پیام را وارد کنید." }
  }

  if (body.length < 10) {
    return { success: false, message: "متن پیام باید حداقل ۱۰ نویسه باشد." }
  }

  if (body.length > 4000) {
    return { success: false, message: "متن پیام بیش از حد طولانی است." }
  }

  const created = await createContactMessageRepository({
    userId: input.userId,
    name,
    email,
    phone,
    subject: subject.slice(0, 200),
    message: body,
  })

  await notifySuperAdmins(
    "پیام پشتیبانی جدید",
    `${name}: ${subject}`,
    created.id
  ).catch(() => undefined)

  return {
    success: true,
    message: "پیام شما ثبت شد. در اسرع وقت پاسخ داده می‌شود.",
  }
}
