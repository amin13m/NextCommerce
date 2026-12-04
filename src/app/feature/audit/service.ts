import {
  cleanupAuditLogsRepository,
  getAuditLogByIdRepository,
  getAuditLogsRepository,
} from "./repository"
import { auditCleanupSchema } from "./schema"
import type {
  AuditCleanupState,
  AuditLogDetail,
  AuditLogListResult,
  AuditLogQuery,
} from "./types"

function startOfDay(value: string): Date | undefined {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return undefined
  }

  date.setHours(0, 0, 0, 0)
  return date
}

function endOfDay(value: string): Date | undefined {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return undefined
  }

  date.setHours(23, 59, 59, 999)
  return date
}

export async function getAuditLogs(
  query: AuditLogQuery
): Promise<AuditLogListResult> {
  const range = {
    from: query.from ? startOfDay(query.from) : undefined,
    to: query.to ? endOfDay(query.to) : undefined,
  }

  const { rows, total, page, pageSize, actions, entities } =
    await getAuditLogsRepository(query, range)

  return {
    items: rows,
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
    actions,
    entities,
  }
}

export async function getAuditLogDetail(
  id: number
): Promise<AuditLogDetail | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null
  }

  return getAuditLogByIdRepository(id)
}

/**
 * Cleanup is a Super Admin-only operation. The cutoff must be in the past so a
 * single request cannot erase the log that records the cleanup itself.
 */
export async function cleanupAuditLogs(
  input: unknown,
  adminId: number
): Promise<AuditCleanupState> {
  const parsed = auditCleanupSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات پاک‌سازی معتبر نیست.",
    }
  }

  const cutoffAt = new Date(parsed.data.cutoff)

  if (cutoffAt.getTime() >= Date.now()) {
    return {
      success: false,
      message: "تاریخ برش باید در گذشته باشد.",
    }
  }

  const { deletedCount } = cleanupAuditLogsRepository(
    adminId,
    cutoffAt,
    parsed.data.note
  )

  return {
    success: true,
    deletedCount,
    message: `${deletedCount} رکورد قدیمی پاک شد و شواهد پاک‌سازی ثبت گردید.`,
  }
}
