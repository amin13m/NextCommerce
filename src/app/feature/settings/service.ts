import { hasPermission } from "@/app/feature/auth/auth"
import type { SafeUser } from "@/app/feature/auth/types"
import { getPaymentProvider } from "@/app/feature/payment/providers"
import { formatPrice } from "@/lib/format"

import {
  SETTINGS_FIELDS,
  SETTINGS_SECTIONS,
  getSettingField,
  getSettingsSection,
  isSettingsSectionId,
} from "./defaults"
import {
  getAllSettingsRepository,
  getSettingsHistoryRepository,
  updateSettingsRepository,
} from "./repository"
import { parseSettingsForm } from "./schema"
import type {
  CheckoutPaymentContext,
  CheckoutPaymentMethod,
  GeneralSettings,
  InventorySettings,
  OrderSettings,
  PaymentAvailabilityResult,
  SecuritySettings,
  SettingValue,
  SettingsActionState,
  SettingsHistoryItem,
  SettingsMap,
  SettingsOverview,
  SettingsSectionId,
} from "./types"

/* ==========================================================================
   CACHE
   ========================================================================== */

const CACHE_TTL_MS = 15_000

let settingsCache: { loadedAt: number; values: SettingsMap } | null = null

export function invalidateSettingsCache() {
  settingsCache = null
}

function parseStoredValue(
  definitionDefault: SettingValue,
  raw: string
): SettingValue {
  try {
    const parsed = JSON.parse(raw)

    if (
      typeof parsed === "string" ||
      typeof parsed === "number" ||
      typeof parsed === "boolean"
    ) {
      return parsed
    }
  } catch {
    // Malformed legacy value: fall back to the catalogue default.
  }

  return definitionDefault
}

async function loadSettings(): Promise<SettingsMap> {
  const values: SettingsMap = {}

  for (const field of SETTINGS_FIELDS) {
    values[field.key] = field.defaultValue
  }

  const rows = await getAllSettingsRepository()

  for (const row of rows) {
    const field = getSettingField(row.key)

    if (!field) continue

    values[row.key] = parseStoredValue(field.defaultValue, row.value)
  }

  return values
}

/**
 * Small TTL cache shared by the storefront, checkout and admin pages. Writes go
 * through the settings service, which invalidates the cache immediately and
 * revalidates the affected paths, so administrators see their change at once.
 */
export async function getStoreSettings(
  force = false
): Promise<SettingsMap> {
  if (
    !force &&
    settingsCache &&
    Date.now() - settingsCache.loadedAt < CACHE_TTL_MS
  ) {
    return settingsCache.values
  }

  const values = await loadSettings()
  settingsCache = { loadedAt: Date.now(), values }
  return values
}

/* ==========================================================================
   TYPED READERS
   ========================================================================== */

function readString(
  values: SettingsMap,
  key: string,
  fallback: string
): string {
  const value = values[key]
  return typeof value === "string" ? value : fallback
}

function readNumber(
  values: SettingsMap,
  key: string,
  fallback: number
): number {
  const value = values[key]
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback
}

function readBoolean(
  values: SettingsMap,
  key: string,
  fallback: boolean
): boolean {
  const value = values[key]
  return typeof value === "boolean" ? value : fallback
}

export async function getGeneralSettings(): Promise<GeneralSettings> {
  const values = await getStoreSettings()

  return {
    storeName: readString(values, "general.storeName", "فروشگاه آنلاین"),
    tagline: readString(values, "general.tagline", ""),
    logoUrl: readString(values, "general.logoUrl", ""),
    supportEmail: readString(values, "general.supportEmail", ""),
    supportPhone: readString(values, "general.supportPhone", ""),
    address: readString(values, "general.address", ""),
    currency: readString(values, "general.currency", "IRT"),
    timezone: readString(values, "general.timezone", "Asia/Tehran"),
    language: readString(values, "general.language", "fa"),
    storeOpen: readBoolean(values, "general.storeOpen", true),
    storeClosedMessage: readString(
      values,
      "general.storeClosedMessage",
      "فروشگاه موقتاً بسته است."
    ),
    supportHours: readString(values, "general.supportHours", ""),
  }
}

export async function getPublicStoreSettings(): Promise<SettingsMap> {
  const values = await getStoreSettings()
  const publicValues: SettingsMap = {}

  for (const field of SETTINGS_FIELDS) {
    if (!field.isPublic) continue
    publicValues[field.key] =
      values[field.key] ?? field.defaultValue
  }

  return publicValues
}

export async function getStoreDisplayName(): Promise<string> {
  const publicValues = await getPublicStoreSettings()
  return readString(publicValues, "general.storeName", "فروشگاه آنلاین")
}

export async function getInventorySettings(): Promise<InventorySettings> {
  const values = await getStoreSettings()

  return {
    lowStockThreshold: Math.max(
      1,
      readNumber(values, "inventory.lowStockThreshold", 10)
    ),
    requireAdjustmentReason: readBoolean(
      values,
      "inventory.requireAdjustmentReason",
      false
    ),
    outOfStockBehavior: readString(
      values,
      "inventory.outOfStockBehavior",
      "block"
    ),
    reserveOnOrder: readBoolean(
      values,
      "inventory.reserveOnOrder",
      true
    ),
    lowStockNote: readString(values, "inventory.lowStockNote", ""),
    fulfillmentNote: readString(
      values,
      "inventory.fulfillmentNote",
      ""
    ),
  }
}

export async function getSecuritySettings(): Promise<SecuritySettings> {
  const values = await getStoreSettings()

  return {
    minPasswordLength: Math.min(
      40,
      Math.max(6, readNumber(values, "security.minPasswordLength", 6))
    ),
    requireComplexPassword: readBoolean(
      values,
      "security.requireComplexPassword",
      false
    ),
    allowRegistration: readBoolean(
      values,
      "security.allowRegistration",
      true
    ),
    sessionDays: Math.min(
      30,
      Math.max(1, readNumber(values, "security.sessionDays", 7))
    ),
    notice: readString(values, "security.notice", ""),
  }
}

export async function getOrderSettings(): Promise<OrderSettings> {
  const values = await getStoreSettings()

  return {
    customerCancellationEnabled: readBoolean(
      values,
      "order.customerCancellationEnabled",
      true
    ),
    adminCancellationEnabled: readBoolean(
      values,
      "order.adminCancellationEnabled",
      true
    ),
    codAdminConfirmationEnabled: readBoolean(
      values,
      "order.codAdminConfirmationEnabled",
      true
    ),
    processingNote: readString(values, "order.processingNote", ""),
    codCollectionNote: readString(
      values,
      "order.codCollectionNote",
      ""
    ),
  }
}

/* ==========================================================================
   PAYMENT AVAILABILITY
   ========================================================================== */

type PaymentMethodConfig = {
  method: "cod" | "online"
  enabled: boolean
  label: string
  description: string
  priority: number
  minAmount: number
  maxAmount: number
  provider: string
  badge?: string
}

function getPaymentMethodConfigs(values: SettingsMap): PaymentMethodConfig[] {
  return [
    {
      method: "cod",
      enabled: readBoolean(values, "payment.cod.enabled", true),
      label: readString(
        values,
        "payment.cod.label",
        "پرداخت در محل"
      ),
      description: readString(
        values,
        "payment.cod.description",
        ""
      ),
      priority: readNumber(values, "payment.cod.priority", 1),
      minAmount: readNumber(values, "payment.cod.minAmount", 0),
      maxAmount: readNumber(values, "payment.cod.maxAmount", 0),
      provider: "cod",
    },
    {
      method: "online",
      enabled: readBoolean(values, "payment.online.enabled", true),
      label: readString(
        values,
        "payment.online.label",
        "پرداخت آنلاین"
      ),
      description: readString(
        values,
        "payment.online.description",
        ""
      ),
      priority: readNumber(values, "payment.online.priority", 2),
      minAmount: readNumber(
        values,
        "payment.online.minAmount",
        0
      ),
      maxAmount: readNumber(
        values,
        "payment.online.maxAmount",
        0
      ),
      provider: readString(
        values,
        "payment.online.provider",
        "mock"
      ),
      badge: "درگاه آزمایشی",
    },
  ]
}

function checkAmountRange(
  config: PaymentMethodConfig,
  amount: number
): PaymentAvailabilityResult {
  if (config.minAmount > 0 && amount < config.minAmount) {
    return {
      ok: false,
      message: `حداقل مبلغ برای «${config.label}» ${formatPrice(
        config.minAmount
      )} تومان است.`,
    }
  }

  if (config.maxAmount > 0 && amount > config.maxAmount) {
    return {
      ok: false,
      message: `حداکثر مبلغ برای «${config.label}» ${formatPrice(
        config.maxAmount
      )} تومان است.`,
    }
  }

  return { ok: true }
}

function checkProvider(config: PaymentMethodConfig): PaymentAvailabilityResult {
  if (config.method !== "online") return { ok: true }

  if (!getPaymentProvider(config.provider)) {
    return {
      ok: false,
      message: "درگاه پرداخت آنلاین در دسترس نیست.",
    }
  }

  return { ok: true }
}

export async function getCheckoutPaymentContext(
  amount: number
): Promise<CheckoutPaymentContext> {
  const values = await getStoreSettings()
  const general = await getGeneralSettings()

  if (!general.storeOpen) {
    return {
      storeOpen: false,
      storeClosedMessage: general.storeClosedMessage,
      methods: [],
    }
  }

  const methods: CheckoutPaymentMethod[] = getPaymentMethodConfigs(values)
    .filter((config) => config.enabled)
    .sort((a, b) => a.priority - b.priority)
    .map((config) => {
      const range = checkAmountRange(config, amount)
      const provider = checkProvider(config)
      const unavailableReason = !range.ok
        ? range.message
        : !provider.ok
          ? provider.message
          : undefined

      return {
        method: config.method,
        label: config.label,
        description: config.description,
        priority: config.priority,
        available: unavailableReason === undefined,
        unavailableReason,
        badge: config.badge,
      }
    })

  return {
    storeOpen: true,
    storeClosedMessage: general.storeClosedMessage,
    methods,
  }
}

/**
 * Server-side availability gate used by `placeOrder`. The checkout UI is only
 * a hint; every direct request is validated here as well.
 */
export async function assertPaymentMethodAvailable(
  method: "cod" | "online",
  amount: number
): Promise<PaymentAvailabilityResult> {
  /*
   * Availability is enforced from a fresh database read (not the short-lived
   * display cache) so a just-disabled method cannot slip through a direct
   * Server Action call.
   */
  const values = await getStoreSettings(true)

  if (!readBoolean(values, "general.storeOpen", true)) {
    return {
      ok: false,
      message: readString(
        values,
        "general.storeClosedMessage",
        "فروشگاه موقتاً بسته است."
      ),
    }
  }

  const config = getPaymentMethodConfigs(values).find(
    (item) => item.method === method
  )

  if (!config || !config.enabled) {
    return {
      ok: false,
      message: "این روش پرداخت توسط مدیر فروشگاه غیرفعال شده است.",
    }
  }

  const range = checkAmountRange(config, amount)
  if (!range.ok) return range

  const provider = checkProvider(config)
  if (!provider.ok) return provider

  return { ok: true }
}

/* ==========================================================================
   HISTORY & OVERVIEW
   ========================================================================== */

function parseHistoryValue(value: string | null): SettingValue | null {
  if (value === null) return null

  try {
    const parsed = JSON.parse(value)

    if (
      typeof parsed === "string" ||
      typeof parsed === "number" ||
      typeof parsed === "boolean"
    ) {
      return parsed
    }
  } catch {
    // Ignore malformed rows.
  }

  return null
}

function sectionForKey(key: string): SettingsSectionId | "unknown" {
  const section = key.split(".")[0]
  return isSettingsSectionId(section) ? section : "unknown"
}

export async function getSettingsHistory(
  limit = 20
): Promise<SettingsHistoryItem[]> {
  const rows = await getSettingsHistoryRepository(limit)

  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    label: getSettingField(row.key)?.label ?? row.key,
    section: sectionForKey(row.key),
    previousValue: parseHistoryValue(row.previousValue),
    newValue: parseHistoryValue(row.newValue) ?? "",
    changedByName: row.changedByName ?? null,
    createdAt: row.createdAt ?? null,
  }))
}

export async function getSettingsOverview(): Promise<SettingsOverview> {
  const [values, recentHistory] = await Promise.all([
    getStoreSettings(),
    getSettingsHistory(6),
  ])

  const enabledPaymentMethods = getPaymentMethodConfigs(values)
    .filter((config) => config.enabled)
    .sort((a, b) => a.priority - b.priority)
    .map((config) => config.label)

  const configuredCount = SETTINGS_FIELDS.filter(
    (field) => values[field.key] !== field.defaultValue
  ).length

  const latest = recentHistory[0] ?? null

  return {
    sectionCount: SETTINGS_SECTIONS.length,
    configuredCount,
    lastUpdatedAt: latest?.createdAt ?? null,
    lastUpdatedByName: latest?.changedByName ?? null,
    storeName: readString(
      values,
      "general.storeName",
      "فروشگاه آنلاین"
    ),
    storeOpen: readBoolean(values, "general.storeOpen", true),
    currency: readString(values, "general.currency", "IRT"),
    enabledPaymentMethods,
    lowStockThreshold: Math.max(
      1,
      readNumber(values, "inventory.lowStockThreshold", 10)
    ),
    recentHistory,
  }
}

/* ==========================================================================
   UPDATE
   ========================================================================== */

export async function updateSettingsSection(
  sectionId: string,
  formData: FormData,
  actor: SafeUser
): Promise<SettingsActionState> {
  if (!hasPermission(actor, "settings.manage")) {
    return {
      success: false,
      message: "شما مجوز تغییر تنظیمات فروشگاه را ندارید.",
    }
  }

  if (!isSettingsSectionId(sectionId)) {
    return {
      success: false,
      message: "بخش تنظیمات معتبر نیست.",
    }
  }

  const section = getSettingsSection(sectionId)

  if (section.kind !== "form") {
    return {
      success: false,
      message: "این بخش از تنظیمات قابل ویرایش نیست.",
    }
  }

  const parsed = parseSettingsForm(section, formData)

  if (!parsed.success) {
    return { success: false, message: parsed.message }
  }

  const changed = await updateSettingsRepository({
    section: section.id,
    actorId: actor.id,
    values: parsed.values,
  })

  invalidateSettingsCache()

  return {
    success: true,
    message:
      changed.length > 0
        ? `${changed.length} تنظیم با موفقیت ذخیره و در سوابق حسابرسی ثبت شد.`
        : "تغییری برای ذخیره وجود نداشت.",
    changedKeys: changed.map((entry) => entry.key),
  }
}
