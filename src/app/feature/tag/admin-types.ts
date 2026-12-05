export interface AdminTagListItem {
  id: number
  name: string
  slug: string
  createdAt: Date | null
  usageCount: number
}

export interface TagAdminListResult {
  items: AdminTagListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export type TagAdminMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }
