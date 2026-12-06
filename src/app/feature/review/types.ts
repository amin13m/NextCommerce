export type ReviewStatus = "pending" | "approved" | "rejected"

export interface ReviewListQuery {
  search?: string
  status?: ReviewStatus | "all"
  productId?: number
  page?: number
}

export interface AdminReviewListItem {
  id: number
  rating: number
  comment: string | null
  status: ReviewStatus
  createdAt: Date | null
  moderatedAt: Date | null
  moderationNote: string | null
  productId: number
  productName: string
  productSlug: string
  userId: number
  userName: string
  userEmail: string
  moderatorName: string | null
}

export interface AdminReviewListResult {
  items: AdminReviewListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  pendingCount: number
}

export interface ReviewStats {
  total: number
  pending: number
  approved: number
  rejected: number
  averageRating: number
}

export type ReviewMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }

export interface ProductReviewDisplay {
  id: number
  rating: number
  comment: string | null
  userName: string
  createdAt: Date | null
}

export type ReviewEligibilityReason =
  | "ok"
  | "not_authenticated"
  | "not_purchased"
  | "not_delivered"

export interface ReviewEligibility {
  eligible: boolean
  reason: ReviewEligibilityReason
  orderItemId: number | null
}

export interface CustomerReviewState {
  id: number
  productId: number
  rating: number
  comment: string | null
  status: ReviewStatus
  createdAt: Date | null
  updatedAt: Date | null
}

export interface ProductReviewContext {
  review: CustomerReviewState | null
  eligibility: ReviewEligibility
}
