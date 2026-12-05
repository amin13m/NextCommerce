import { desc, eq } from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  settingsHistory,
  storeSettings,
  users,
} from "@/db/schema"

import type { SettingValue, SettingsSectionId } from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export interface SettingsChangedEntry {
  key: string
  before: SettingValue | null
  after: SettingValue
}

export async function getAllSettingsRepository() {
  return db
    .select({
      key: storeSettings.key,
      value: storeSettings.value,
      updatedBy: storeSettings.updatedBy,
      updatedAt: storeSettings.updatedAt,
    })
    .from(storeSettings)
}

export async function getSettingsHistoryRepository(limit = 20) {
  return db
    .select({
      id: settingsHistory.id,
      key: settingsHistory.key,
      previousValue: settingsHistory.previousValue,
      newValue: settingsHistory.newValue,
      changedBy: settingsHistory.changedBy,
      changedByName: users.name,
      metadata: settingsHistory.metadata,
      createdAt: settingsHistory.createdAt,
    })
    .from(settingsHistory)
    .leftJoin(users, eq(users.id, settingsHistory.changedBy))
    .orderBy(
      desc(settingsHistory.createdAt),
      desc(settingsHistory.id)
    )
    .limit(Math.min(Math.max(limit, 1), 100))
}

function parseStoredValue(value: string | null): SettingValue | null {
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
    // Ignore malformed legacy values; the caller falls back to defaults.
  }

  return null
}

/**
 * Writes only the values that actually changed. The update, per-setting
 * history rows and the summary admin log are committed in one transaction so a
 * settings change can never be silent or partially applied.
 */
export async function updateSettingsRepository(input: {
  section: SettingsSectionId
  actorId: number
  values: Record<string, SettingValue>
}): Promise<SettingsChangedEntry[]> {
  return db.transaction((tx: DbTx) => {
    const now = new Date()
    const changed: SettingsChangedEntry[] = []

    for (const [key, value] of Object.entries(input.values)) {
      const existing = tx
        .select({ value: storeSettings.value })
        .from(storeSettings)
        .where(eq(storeSettings.key, key))
        .get()

      const serialized = JSON.stringify(value)

      if (existing?.value === serialized) {
        continue
      }

      if (existing) {
        tx.update(storeSettings)
          .set({
            value: serialized,
            updatedBy: input.actorId,
            updatedAt: now,
          })
          .where(eq(storeSettings.key, key))
          .run()
      } else {
        tx.insert(storeSettings)
          .values({
            key,
            value: serialized,
            updatedBy: input.actorId,
            updatedAt: now,
          })
          .run()
      }

      tx.insert(settingsHistory)
        .values({
          key,
          previousValue: existing?.value ?? null,
          newValue: serialized,
          changedBy: input.actorId,
          metadata: JSON.stringify({ section: input.section }),
          createdAt: now,
        })
        .run()

      changed.push({
        key,
        before: parseStoredValue(existing?.value ?? null),
        after: value,
      })
    }

    if (changed.length > 0) {
      tx.insert(adminLogs)
        .values({
          adminId: input.actorId,
          action: "SETTINGS_UPDATED",
          entity: "settings",
          entityId: null,
          description: `تنظیمات «${input.section}» به‌روزرسانی شد (${changed.length} تغییر).`,
          metadata: JSON.stringify({
            section: input.section,
            changes: changed,
          }),
          createdAt: now,
        })
        .run()
    }

    return changed
  })
}
