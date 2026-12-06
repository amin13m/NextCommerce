export type ModuleId =
  | "products"
  | "categories"
  | "brands"
  | "tags"
  | "inventory"
  | "warehouses"
  | "orders"
  | "customers"
  | "payments"
  | "fulfillment"
  | "courier"
  | "discounts"
  | "reviews"
  | "questions"
  | "media"
  | "messages"
  | "reports"
  | "content"
  | "notifications"
  | "tasks"
  | "staff"
  | "roles"
  | "settings"
  | "audit"

export interface ModuleDefinition {
  id: ModuleId
  title: string
  description: string
  /** Other modules that must stay enabled while this module is enabled. */
  dependencies: ModuleId[]
}

export interface ModuleState extends ModuleDefinition {
  enabled: boolean
  /** Enabled modules that depend on this one and block disabling it. */
  enabledDependents: ModuleId[]
}

export interface ModuleStatus {
  id: ModuleId
  enabled: boolean
}

export type ModuleMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }

export const MODULE_SETTING_PREFIX = "modules."
export const MODULE_SETTING_SUFFIX = ".enabled"

export function moduleSettingKey(id: ModuleId): string {
  return `${MODULE_SETTING_PREFIX}${id}${MODULE_SETTING_SUFFIX}`
}
