export type MessageStatus = "new" | "open" | "replied" | "closed"

export interface MessageListQuery {
  search?: string
  status?: MessageStatus | "all"
  assignedTo?: number | "unassigned"
  page?: number
}

export interface AdminMessageListItem {
  id: number
  name: string
  email: string
  phone: string | null
  subject: string
  status: MessageStatus
  assignedTo: number | null
  assignedName: string | null
  replyCount: number
  createdAt: Date | null
}

export interface MessageReplyItem {
  id: number
  body: string
  isStaff: boolean
  createdAt: Date | null
  authorName: string | null
}

export interface MessageDetail {
  message: AdminMessageListItem & { message: string }
  replies: MessageReplyItem[]
}

export interface MessageListResult {
  items: AdminMessageListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  counts: {
    new: number
    open: number
    replied: number
    closed: number
  }
}

export type MessageMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }
