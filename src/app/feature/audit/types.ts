export type AuditLogQuery = {
  search?: string
  action?: string
  entity?: string
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

export type AuditLogItem = {
  id: number
  adminId: number | null
  adminName: string | null
  action: string
  entity: string
  entityId: number | null
  description: string | null
  metadata: string | null
  createdAt: Date | null
}

export type AuditLogListResult = {
  items: AuditLogItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  actions: string[]
  entities: string[]
}

export type AuditLogDetail = AuditLogItem

export type AuditCleanupState = {
  success: boolean
  message?: string
  deletedCount?: number
}
