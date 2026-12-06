import {
  and,
  count,
  desc,
  eq,
  inArray,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  productQuestionAnswers,
  productQuestions,
  products,
  users,
} from "@/db/schema"

import { insertCustomerNotificationTx } from "@/app/feature/notifications/order-events"

import type {
  AdminQuestionListResult,
  CustomerQuestionItem,
  ProductQuestionDisplay,
  QuestionAnswerHistoryItem,
  QuestionListQuery,
  QuestionMutationResult,
  QuestionStatus,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

function toStatus(value: string | null | undefined): QuestionStatus {
  return value === "answered" || value === "closed" ? value : "pending"
}

function answeredByNameSql() {
  return sql<string | null>`(
    SELECT m.name FROM users m WHERE m.id = ${productQuestions.answeredBy}
  )`
}

/* ==========================================================================
   PUBLIC / CUSTOMER READS
   ========================================================================== */

export async function getProductQuestionsRepository(
  productId: number,
  limit = 20
): Promise<ProductQuestionDisplay[]> {
  const rows = await db
    .select({
      id: productQuestions.id,
      question: productQuestions.question,
      answer: productQuestions.answer,
      status: productQuestions.status,
      userName: users.name,
      createdAt: productQuestions.createdAt,
      answeredAt: productQuestions.answeredAt,
    })
    .from(productQuestions)
    .innerJoin(users, eq(users.id, productQuestions.userId))
    .where(
      and(
        eq(productQuestions.productId, productId),
        inArray(productQuestions.status, ["answered", "closed"]),
        sql`${productQuestions.answer} IS NOT NULL`
      )
    )
    .orderBy(desc(productQuestions.answeredAt), desc(productQuestions.id))
    .limit(limit)

  return rows.map((row) => ({
    ...row,
    status: toStatus(row.status),
  }))
}

export async function getCustomerProductQuestionsRepository(
  userId: number,
  productId: number
): Promise<CustomerQuestionItem[]> {
  const rows = await db
    .select({
      id: productQuestions.id,
      productId: productQuestions.productId,
      productName: products.name,
      productSlug: products.slug,
      question: productQuestions.question,
      answer: productQuestions.answer,
      status: productQuestions.status,
      createdAt: productQuestions.createdAt,
      answeredAt: productQuestions.answeredAt,
    })
    .from(productQuestions)
    .innerJoin(products, eq(products.id, productQuestions.productId))
    .where(
      and(
        eq(productQuestions.userId, userId),
        eq(productQuestions.productId, productId)
      )
    )
    .orderBy(desc(productQuestions.createdAt), desc(productQuestions.id))

  return rows.map((row) => ({ ...row, status: toStatus(row.status) }))
}

export async function getCustomerQuestionsRepository(
  userId: number
): Promise<CustomerQuestionItem[]> {
  const rows = await db
    .select({
      id: productQuestions.id,
      productId: productQuestions.productId,
      productName: products.name,
      productSlug: products.slug,
      question: productQuestions.question,
      answer: productQuestions.answer,
      status: productQuestions.status,
      createdAt: productQuestions.createdAt,
      answeredAt: productQuestions.answeredAt,
    })
    .from(productQuestions)
    .innerJoin(products, eq(products.id, productQuestions.productId))
    .where(eq(productQuestions.userId, userId))
    .orderBy(desc(productQuestions.createdAt), desc(productQuestions.id))

  return rows.map((row) => ({ ...row, status: toStatus(row.status) }))
}

/* ==========================================================================
   ADMIN READS
   ========================================================================== */

function buildAdminConditions(query: QuestionListQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.status && query.status !== "all") {
    conditions.push(eq(productQuestions.status, query.status))
  }

  const term = query.search?.trim()

  if (term) {
    const value = `%${term}%`
    conditions.push(
      or(
        like(productQuestions.question, value),
        like(productQuestions.answer, value),
        sql`EXISTS (
          SELECT 1 FROM products p WHERE p.id = ${productQuestions.productId}
          AND p.name LIKE ${value}
        )`,
        sql`EXISTS (
          SELECT 1 FROM users u WHERE u.id = ${productQuestions.userId}
          AND (u.name LIKE ${value} OR u.email LIKE ${value})
        )`
      ) as SQL
    )
  }

  return conditions
}

export async function getAdminQuestionsRepository(
  query: QuestionListQuery
): Promise<AdminQuestionListResult> {
  const page = query.page && query.page > 0 ? query.page : 1
  const pageSize = 20
  const conditions = buildAdminConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [rows, totals, statusTotals] = await Promise.all([
    db
      .select({
        id: productQuestions.id,
        question: productQuestions.question,
        answer: productQuestions.answer,
        status: productQuestions.status,
        productId: productQuestions.productId,
        productName: products.name,
        productSlug: products.slug,
        userId: productQuestions.userId,
        userName: users.name,
        userEmail: users.email,
        answeredByName: answeredByNameSql(),
        answeredAt: productQuestions.answeredAt,
        createdAt: productQuestions.createdAt,
        updatedAt: productQuestions.updatedAt,
      })
      .from(productQuestions)
      .innerJoin(users, eq(users.id, productQuestions.userId))
      .innerJoin(products, eq(products.id, productQuestions.productId))
      .where(where)
      .orderBy(desc(productQuestions.createdAt), desc(productQuestions.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(productQuestions).where(where),
    db
      .select({ status: productQuestions.status, total: count() })
      .from(productQuestions)
      .groupBy(productQuestions.status),
  ])

  const statusMap = new Map(
    statusTotals.map((row) => [row.status, Number(row.total)])
  )

  return {
    items: rows.map((row) => ({
      ...row,
      status: toStatus(row.status),
    })),
    total: Number(totals[0]?.total ?? 0),
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(Number(totals[0]?.total ?? 0) / pageSize), 1),
    pendingCount: statusMap.get("pending") ?? 0,
    answeredCount: statusMap.get("answered") ?? 0,
  }
}

export async function getQuestionAnswerHistoryRepository(
  questionId: number
): Promise<QuestionAnswerHistoryItem[]> {
  const rows = await db
    .select({
      id: productQuestionAnswers.id,
      questionId: productQuestionAnswers.questionId,
      answer: productQuestionAnswers.answer,
      answeredByName: sql<string | null>`(
        SELECT m.name FROM users m WHERE m.id = ${productQuestionAnswers.answeredBy}
      )`,
      createdAt: productQuestionAnswers.createdAt,
    })
    .from(productQuestionAnswers)
    .where(eq(productQuestionAnswers.questionId, questionId))
    .orderBy(desc(productQuestionAnswers.createdAt))

  return rows
}

export async function getQuestionAnswerHistoryForIdsRepository(
  questionIds: number[]
): Promise<QuestionAnswerHistoryItem[]> {
  if (questionIds.length === 0) return []

  return db
    .select({
      id: productQuestionAnswers.id,
      questionId: productQuestionAnswers.questionId,
      answer: productQuestionAnswers.answer,
      answeredByName: sql<string | null>`(
        SELECT m.name FROM users m WHERE m.id = ${productQuestionAnswers.answeredBy}
      )`,
      createdAt: productQuestionAnswers.createdAt,
    })
    .from(productQuestionAnswers)
    .where(inArray(productQuestionAnswers.questionId, questionIds))
    .orderBy(desc(productQuestionAnswers.createdAt))
}

export async function getQuestionByIdRepository(id: number) {
  const rows = await db
    .select({
      id: productQuestions.id,
      productId: productQuestions.productId,
      userId: productQuestions.userId,
      status: productQuestions.status,
      answer: productQuestions.answer,
    })
    .from(productQuestions)
    .where(eq(productQuestions.id, id))
    .limit(1)

  const row = rows[0]

  return row ? { ...row, status: toStatus(row.status) } : null
}

/* ==========================================================================
   WRITES
   ========================================================================== */

export async function createQuestionRepository(
  userId: number,
  productId: number,
  question: string
): Promise<QuestionMutationResult> {
  return db.transaction((tx) => {
    const product = tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .get()

    if (!product) {
      return { success: false as const, message: "محصول موردنظر پیدا نشد." }
    }

    tx.insert(productQuestions)
      .values({
        productId,
        userId,
        question,
        status: "pending",
      })
      .run()

    return {
      success: true as const,
      message: "پرسش شما ثبت شد و پس از پاسخ کارشناسان نمایش داده می‌شود.",
    }
  })
}

function insertQuestionLogTx(
  tx: DbTx,
  input: {
    adminId: number
    action: string
    questionId: number
    description: string
    metadata?: Record<string, unknown>
  }
) {
  tx.insert(adminLogs)
    .values({
      adminId: input.adminId,
      action: input.action,
      entity: "product_question",
      entityId: input.questionId,
      description: input.description,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      createdAt: new Date(),
    })
    .run()
}

/**
 * Writes the current answer, appends it to the answer history, records an audit
 * event and notifies the asking customer. All four records share one
 * transaction so the notification can never point at a missing answer.
 */
export function answerQuestionRepository(
  questionId: number,
  adminId: number,
  answer: string
): QuestionMutationResult {
  return db.transaction((tx) => {
    const question = tx
      .select({
        id: productQuestions.id,
        productId: productQuestions.productId,
        userId: productQuestions.userId,
        question: productQuestions.question,
        answer: productQuestions.answer,
        status: productQuestions.status,
      })
      .from(productQuestions)
      .where(eq(productQuestions.id, questionId))
      .get()

    if (!question) {
      return { success: false as const, message: "پرسش موردنظر پیدا نشد." }
    }

    const now = new Date()

    tx.update(productQuestions)
      .set({
        answer,
        status: "answered",
        answeredBy: adminId,
        answeredAt: now,
        updatedAt: now,
      })
      .where(eq(productQuestions.id, questionId))
      .run()

    tx.insert(productQuestionAnswers)
      .values({
        questionId,
        answer,
        answeredBy: adminId,
        createdAt: now,
      })
      .run()

    insertQuestionLogTx(tx, {
      adminId,
      action: question.answer ? "QUESTION_ANSWER_EDITED" : "QUESTION_ANSWERED",
      questionId,
      description: `پرسش #${questionId} برای محصول #${question.productId} پاسخ داده شد.`,
      metadata: {
        before: question.answer ? { answer: question.answer } : null,
        after: { answer },
      },
    })

    insertCustomerNotificationTx(tx, {
      userId: question.userId,
      type: "question.answered",
      title: "پرسش شما پاسخ داده شد",
      body: `پرسش شما درباره محصول پاسخ داده شد: ${answer.slice(0, 120)}`,
      priority: "normal",
      href: `/questions#question-${questionId}`,
      entityType: "product_question",
      entityId: questionId,
      dedupeKey: `customer:question:${questionId}:answered:${now.getTime()}`,
    })

    return {
      success: true as const,
      message: question.answer ? "پاسخ ویرایش شد." : "پاسخ ثبت شد.",
    }
  })
}

export function updateQuestionStatusRepository(
  questionId: number,
  adminId: number,
  status: QuestionStatus
): QuestionMutationResult {
  return db.transaction((tx) => {
    const question = tx
      .select({
        id: productQuestions.id,
        status: productQuestions.status,
        answer: productQuestions.answer,
      })
      .from(productQuestions)
      .where(eq(productQuestions.id, questionId))
      .get()

    if (!question) {
      return { success: false as const, message: "پرسش موردنظر پیدا نشد." }
    }

    if (status === "answered" && !question.answer) {
      return {
        success: false as const,
        message: "برای ثبت وضعیت پاسخ‌داده‌شده ابتدا پاسخ را وارد کنید.",
      }
    }

    tx.update(productQuestions)
      .set({ status, updatedAt: new Date() })
      .where(eq(productQuestions.id, questionId))
      .run()

    insertQuestionLogTx(tx, {
      adminId,
      action: `QUESTION_${status.toUpperCase()}`,
      questionId,
      description: `وضعیت پرسش #${questionId} به ${status} تغییر کرد.`,
      metadata: { before: { status: question.status }, after: { status } },
    })

    return { success: true as const, message: "وضعیت پرسش به‌روزرسانی شد." }
  })
}
