export type InventoryStockFilter = "all" | "in" | "low" | "out"

export interface InventoryListQuery {
  search?: string
  filter?: InventoryStockFilter
  page?: number
  pageSize?: number
}

export interface InventoryListItem {
  id: number
  name: string
  sku: string
  stock: number
  status: "draft" | "active" | "archived"
}

export interface InventoryListResult {
  items: InventoryListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export interface InventorySummary {
  totalProducts: number
  totalUnits: number
  lowStock: number
  outOfStock: number
}

export interface InventoryLogItem {
  id: number
  beforeStock: number
  afterStock: number
  reason: string | null
  createdAt: Date | null
}

export type AdjustStockMode = "set" | "increment" | "decrement"

export interface AdjustStockInput {
  productId: number
  variantId?: number | null
  warehouseId?: number | null
  mode: AdjustStockMode
  quantity: number
  reason?: string
}

export type InventoryMutationResult =
  | {
      success: true
      message: string
      before: number
      after: number
    }
  | { success: false; message: string }
