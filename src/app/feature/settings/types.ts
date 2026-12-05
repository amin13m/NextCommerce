export type SettingValue = string | number | boolean

export type SettingFieldType =
  | "text"
  | "textarea"
  | "email"
  | "tel"
  | "url"
  | "number"
  | "boolean"
  | "select"

export interface SettingOption {
  value: string
  label: string
}

export interface SettingFieldDefinition {
  /** Stable persisted key, for example `payment.cod.enabled`. */
  key: string
  /** Form field name used inside the section form. */
  field: string
  label: string
  description?: string
  type: SettingFieldType
  defaultValue: SettingValue
  placeholder?: string
  min?: number
  max?: number
  maxLength?: number
  required?: boolean
  options?: SettingOption[]
  /** Public settings may be read by the storefront/payment pages. */
  isPublic?: boolean
  /** Read-only fields are displayed but never submitted or persisted. */
  readOnly?: boolean
  unit?: string
}

export type SettingsSectionId =
  | "general"
  | "store"
  | "payment"
  | "shipping"
  | "order"
  | "inventory"
  | "notifications"
  | "security"
  | "staff"
  | "audit"

export type SettingsSectionKind = "form" | "staff" | "audit"

export interface SettingsSectionDefinition {
  id: SettingsSectionId
  title: string
  description: string
  kind: SettingsSectionKind
  fields: SettingFieldDefinition[]
}

export type SettingsMap = Record<string, SettingValue>

export type SettingsActionState = {
  success: boolean
  message?: string
  changedKeys?: string[]
}

export interface SettingsHistoryItem {
  id: number
  key: string
  label: string
  section: SettingsSectionId | "unknown"
  previousValue: SettingValue | null
  newValue: SettingValue
  changedByName: string | null
  createdAt: Date | null
}

export interface SettingsOverview {
  sectionCount: number
  configuredCount: number
  lastUpdatedAt: Date | null
  lastUpdatedByName: string | null
  storeName: string
  storeOpen: boolean
  currency: string
  enabledPaymentMethods: string[]
  lowStockThreshold: number
  recentHistory: SettingsHistoryItem[]
}

export interface CheckoutPaymentMethod {
  method: "cod" | "online"
  label: string
  description: string
  priority: number
  available: boolean
  unavailableReason?: string
  badge?: string
}

export interface CheckoutPaymentContext {
  storeOpen: boolean
  storeClosedMessage: string
  methods: CheckoutPaymentMethod[]
}

export type PaymentAvailabilityResult =
  | { ok: true }
  | { ok: false; message: string }

export interface InventorySettings {
  lowStockThreshold: number
  requireAdjustmentReason: boolean
  outOfStockBehavior: string
  reserveOnOrder: boolean
  lowStockNote: string
  fulfillmentNote: string
}

export interface SecuritySettings {
  minPasswordLength: number
  requireComplexPassword: boolean
  allowRegistration: boolean
  sessionDays: number
  notice: string
}

export interface OrderSettings {
  customerCancellationEnabled: boolean
  adminCancellationEnabled: boolean
  codAdminConfirmationEnabled: boolean
  processingNote: string
  codCollectionNote: string
}

export interface GeneralSettings {
  storeName: string
  tagline: string
  logoUrl: string
  supportEmail: string
  supportPhone: string
  address: string
  currency: string
  timezone: string
  language: string
  storeOpen: boolean
  storeClosedMessage: string
  supportHours: string
}
