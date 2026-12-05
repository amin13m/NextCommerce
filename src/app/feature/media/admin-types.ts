import type { Media } from "./types"

export type MediaUsageFilter = "all" | "used" | "orphan"

export type MediaTypeFilter =
  | "all"
  | NonNullable<Media["mediaType"]>

export interface MediaLibraryQuery {
  search?: string
  mediaType?: MediaTypeFilter
  usage?: MediaUsageFilter
  page?: number
}

export interface MediaUsage {
  type: "product" | "brand" | "banner" | "avatar" | "category"
  id: number
  label: string
  href: string
}

export interface AdminMediaListItem {
  id: number
  filename: string
  originalName: string
  mediaType: NonNullable<Media["mediaType"]>
  url: string
  createdAt: Date | null
  usageCount: number
}

export interface MediaLibraryResult {
  items: AdminMediaListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  counts: {
    total: number
    used: number
    orphan: number
  }
}

export type MediaMutationResult =
  | { success: true; message: string; mediaId?: number }
  | { success: false; message: string }
