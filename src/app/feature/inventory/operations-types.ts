export interface WarehouseItem {
  id: number
  name: string
  code: string
  city: string | null
  address: string | null
  phone: string | null
  isActive: boolean
  isDefault: boolean
  stockUnits: number
  productCount: number
}

export interface WarehouseInput {
  id?: number
  name: string
  code: string
  city?: string | null
  address?: string | null
  phone?: string | null
  isActive?: boolean
  isDefault?: boolean
}

export interface WarehouseStockItem {
  warehouseId: number
  warehouseName: string
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  variantLabel: string | null
  stock: number
}

export type InventoryReceiptStatus = "pending" | "confirmed" | "cancelled"

export interface InventoryReceiptItem {
  id: number
  warehouseId: number
  warehouseName: string
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  variantLabel: string | null
  quantity: number
  status: InventoryReceiptStatus
  reference: string | null
  note: string | null
  createdByName: string | null
  confirmedByName: string | null
  createdAt: Date | null
  confirmedAt: Date | null
}

export interface InventoryReceiptInput {
  warehouseId: number
  productId: number
  variantId?: number | null
  quantity: number
  reference?: string | null
  note?: string | null
}

export type InventoryCountStatus = "pending" | "confirmed" | "cancelled"

export interface InventoryCountLine {
  id: number
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  variantLabel: string | null
  systemStock: number
  countedStock: number
  discrepancyReason: string | null
  delta: number
}

export interface InventoryCountItem {
  id: number
  warehouseId: number
  warehouseName: string
  status: InventoryCountStatus
  note: string | null
  createdByName: string | null
  confirmedByName: string | null
  createdAt: Date | null
  confirmedAt: Date | null
  lineCount: number
  discrepancyCount: number
  lines: InventoryCountLine[]
}

export interface InventoryCountInput {
  warehouseId: number
  note?: string | null
  confirm?: boolean
  items: Array<{
    productId: number
    variantId?: number | null
    countedStock: number
    discrepancyReason?: string | null
  }>
}

export interface InventoryOperationResult {
  success: boolean
  message: string
  id?: number
}

export interface StockOption {
  productId: number
  productName: string
  productSku: string
  variantId: number | null
  variantLabel: string | null
  stock: number
}
