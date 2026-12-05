export type BannerPlacement = "hero" | "promotional"

export interface AdminBannerListItem {
  id: number
  title: string
  subtitle: string | null
  mediaId: number | null
  imageUrl: string | null
  linkUrl: string | null
  placement: BannerPlacement
  sortOrder: number
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
  createdAt: Date | null
}

export interface BannerListResult {
  items: AdminBannerListItem[]
  total: number
}

export interface BannerInput {
  id?: number
  title: string
  subtitle?: string | null
  mediaId?: number | null
  imageUrl?: string | null
  linkUrl?: string | null
  placement: BannerPlacement
  sortOrder?: number
  isActive?: boolean
  startsAt?: Date | null
  endsAt?: Date | null
}

export type BannerMutationResult =
  | { success: true; message: string; bannerId?: number }
  | { success: false; message: string }

export interface StorefrontBanner {
  id: number
  title: string
  subtitle: string | null
  imageUrl: string | null
  linkUrl: string | null
}
