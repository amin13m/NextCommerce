import {
  and,
  count,
  desc,
  eq,
  isNull,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  contactMessages,
  messageReplies,
  staffProfiles,
  users,
} from "@/db/schema"

import type {
  MessageListQuery,
  MessageStatus,
} from "./types"

function buildConditions(query: MessageListQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`
    conditions.push(
      or(
        like(contactMessages.name, term),
        like(contactMessages.email, term),
        like(contactMessages.subject, term),
        like(contactMessages.message, term)
      ) as SQL
    )
  }

  if (query.status && query.status !== "all") {
    conditions.push(eq(contactMessages.status, query.status))
  }

  if (query.assignedTo === "unassigned") {
    conditions.push(isNull(contactMessages.assignedTo))
  } else if (typeof query.assignedTo === "number") {
    conditions.push(eq(contactMessages.assignedTo, query.assignedTo))
  }

  return conditions
}

const replyCount = sql<number>`(
  SELECT COUNT(*) FROM message_replies mr WHERE mr.message_id = ${contactMessages.id}
)`

export async function getMessagesRepository(query: MessageListQuery) {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = 20
  const conditions = buildConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals, statusTotals] = await Promise.all([
    db
      .select({
        id: contactMessages.id,
        name: contactMessages.name,
        email: contactMessages.email,
        phone: contactMessages.phone,
        subject: contactMessages.subject,
        status: contactMessages.status,
        assignedTo: contactMessages.assignedTo,
        assignedName: sql<string | null>`(
          SELECT u.name FROM users u WHERE u.id = ${contactMessages.assignedTo}
        )`,
        replyCount,
        createdAt: contactMessages.createdAt,
      })
      .from(contactMessages)
      .where(where)
      .orderBy(desc(contactMessages.createdAt), desc(contactMessages.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(contactMessages).where(where),
    db
      .select({ status: contactMessages.status, total: count() })
      .from(contactMessages)
      .groupBy(contactMessages.status),
  ])

  const statusMap = new Map(
    statusTotals.map((row) => [row.status, Number(row.total)])
  )

  return {
    rows: rows.map((row) => ({
      ...row,
      status: row.status as MessageStatus,
      replyCount: Number(row.replyCount),
    })),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
    counts: {
      new: statusMap.get("new") ?? 0,
      open: statusMap.get("open") ?? 0,
      replied: statusMap.get("replied") ?? 0,
      closed: statusMap.get("closed") ?? 0,
    },
  }
}

export async function getMessageByIdRepository(id: number) {
  const row = await db
    .select({
      id: contactMessages.id,
      name: contactMessages.name,
      email: contactMessages.email,
      phone: contactMessages.phone,
      subject: contactMessages.subject,
      message: contactMessages.message,
      status: contactMessages.status,
      assignedTo: contactMessages.assignedTo,
      assignedName: sql<string | null>`(
        SELECT u.name FROM users u WHERE u.id = ${contactMessages.assignedTo}
      )`,
      replyCount,
      createdAt: contactMessages.createdAt,
    })
    .from(contactMessages)
    .where(eq(contactMessages.id, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!row) return null

  const replies = await db
    .select({
      id: messageReplies.id,
      body: messageReplies.body,
      isStaff: messageReplies.isStaff,
      createdAt: messageReplies.createdAt,
      authorName: sql<string | null>`(
        SELECT u.name FROM users u WHERE u.id = ${messageReplies.authorId}
      )`,
    })
    .from(messageReplies)
    .where(eq(messageReplies.messageId, id))
    .orderBy(messageReplies.createdAt, messageReplies.id)

  return {
    message: {
      ...row,
      status: row.status as MessageStatus,
      replyCount: Number(row.replyCount),
    },
    replies: replies.map((reply) => ({
      ...reply,
      isStaff: Boolean(reply.isStaff),
    })),
  }
}

export async function getMessageStaffRepository() {
  return db
    .select({ id: users.id, name: users.name })
    .from(staffProfiles)
    .innerJoin(users, eq(users.id, staffProfiles.userId))
    .where(and(eq(staffProfiles.isActive, true), eq(users.isActive, true)))
    .orderBy(users.name)
}

export async function updateMessageMetaRepository(
  id: number,
  input: { status?: MessageStatus; assignedTo?: number | null }
) {
  return db
    .update(contactMessages)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(contactMessages.id, id))
    .returning({ id: contactMessages.id })
    .get()
}

export async function addMessageReplyRepository(
  messageId: number,
  authorId: number,
  body: string
) {
  return db.transaction((tx) => {
    const created = tx
      .insert(messageReplies)
      .values({ messageId, authorId, body, isStaff: true })
      .returning({ id: messageReplies.id })
      .get()

    tx.update(contactMessages)
      .set({ status: "replied", updatedAt: new Date() })
      .where(eq(contactMessages.id, messageId))
      .run()

    return created
  })
}

export async function createContactMessageRepository(input: {
  userId: number | null
  name: string
  email: string
  phone: string | null
  subject: string
  message: string
}) {
  return db
    .insert(contactMessages)
    .values({
      ...input,
      status: "new",
    })
    .returning({ id: contactMessages.id })
    .get()
}

export async function getUnassignedNewCountRepository() {
  return db
    .select({ total: count() })
    .from(contactMessages)
    .where(
      and(
        eq(contactMessages.status, "new"),
        isNull(contactMessages.assignedTo)
      )
    )
    .then((rows) => Number(rows[0]?.total ?? 0))
}
