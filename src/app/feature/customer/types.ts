import type { OrderStatus } from "../order/types"

export interface CustomerListQuery {
  search?: string
  status?: "all" | "active" | "inactive"
  page?: number
  pageSize?: number
}

export interface AdminCustomerListItem {
  id: number
  name: string
  email: string
  isActive: boolean
  createdAt: Date | null
  orderCount: number
  totalSpent: number
  lastOrderAt: Date | null
}

export interface AdminCustomerListResult {
  items: AdminCustomerListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface AdminCustomerOrder {
  id: number
  total: number
  status: OrderStatus
  createdAt: Date | null
  itemCount: number
}

export interface AdminCustomerDetail extends AdminCustomerListItem {
  phone: string | null
  wallet: number
  addressCount: number
  paidOrders: number
  canceledOrders: number
  addresses: Array<{
    id: number
    city: string
    street: string
    postalCode: string
    isDefault: boolean
  }>
  orders: AdminCustomerOrder[]
  notes: Array<{
    id: number
    note: string
    createdAt: Date | null
    authorName: string | null
  }>
  walletTransactions: Array<{
    id: number
    amount: number
    balanceAfter: number
    reason: string
    sourceType: string
    createdAt: Date | null
    actorName: string | null
  }>
}

export type CustomerMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }
