import { eq, inArray } from "drizzle-orm"

import { db } from "@/db"
import { adminLogs, settingsHistory, storeSettings } from "@/db/schema"

import type { ModuleId } from "./types"
import { moduleSettingKey } from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

function parseBoolean(raw: string | null | undefined): boolean | null {
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === "boolean" ? parsed : null
  } catch {
    return null
  }
}

/** Reads the persisted availability flags. Missing keys mean "enabled". */
export async function getModuleFlagsRepository(
  ids: ModuleId[]
): Promise<Map<ModuleId, boolean>> {
  const keys = ids.map((id) => moduleSettingKey(id))
  const flags = new Map<ModuleId, boolean>()

  for (const id of ids) flags.set(id, true)

  if (keys.length === 0) return flags

  const rows = await db
    .select({ key: storeSettings.key, value: storeSettings.value })
    .from(storeSettings)
    .where(inArray(storeSettings.key, keys))

  for (const row of rows) {
    const id = ids.find((candidate) => moduleSettingKey(candidate) === row.key)
    if (!id) continue

    const parsed = parseBoolean(row.value)
    if (parsed !== null) flags.set(id, parsed)
  }

  return flags
}

/**
 * Persists availability flags in one transaction together with settings
 * history and an audit entry. No business data is touched, so disabling a
 * module is fully reversible.
 */
export async function setModuleFlagsRepository(input: {
  flags: Array<{ id: ModuleId; enabled: boolean }>
  actorId: number
}): Promise<void> {
  await db.transaction((tx: DbTx) => {
    const now = new Date()

    for (const flag of input.flags) {
      const key = moduleSettingKey(flag.id)
      const serialized = JSON.stringify(flag.enabled)

      const existing = tx
        .select({ value: storeSettings.value })
        .from(storeSettings)
        .where(eq(storeSettings.key, key))
        .get()

      if (existing?.value === serialized) continue

      if (existing) {
        tx.update(storeSettings)
          .set({ value: serialized, updatedBy: input.actorId, updatedAt: now })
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
          metadata: JSON.stringify({ section: "modules" }),
          createdAt: now,
        })
        .run()
    }

    const changed = input.flags.length

    if (changed > 0) {
      tx.insert(adminLogs)
        .values({
          adminId: input.actorId,
          action: "MODULES_UPDATED",
          entity: "modules",
          entityId: null,
          description: `وضعیت دسترسی ${changed} ماژول به‌روزرسانی شد.`,
          metadata: JSON.stringify({ flags: input.flags }),
          createdAt: now,
        })
        .run()
    }
  })
}
