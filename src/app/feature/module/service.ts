import type { SafeUser } from "@/app/feature/auth/types"

import { MODULE_DEFINITIONS, MODULE_MAP } from "./defaults"
import {
  getModuleFlagsRepository,
  setModuleFlagsRepository,
} from "./repository"
import type {
  ModuleId,
  ModuleMutationResult,
  ModuleState,
} from "./types"

const ALL_IDS = MODULE_DEFINITIONS.map((definition) => definition.id)

export async function getModuleStates(): Promise<ModuleState[]> {
  const flags = await getModuleFlagsRepository(ALL_IDS)

  return MODULE_DEFINITIONS.map((definition) => {
    const enabled = flags.get(definition.id) ?? true

    const enabledDependents = MODULE_DEFINITIONS.filter(
      (candidate) =>
        (flags.get(candidate.id) ?? true) &&
        candidate.dependencies.includes(definition.id)
    ).map((candidate) => candidate.id)

    return { ...definition, enabled, enabledDependents }
  })
}

export async function getEnabledModuleIds(): Promise<ModuleId[]> {
  const flags = await getModuleFlagsRepository(ALL_IDS)
  return ALL_IDS.filter((id) => flags.get(id) ?? true)
}

export async function isModuleEnabled(id: ModuleId): Promise<boolean> {
  const flags = await getModuleFlagsRepository([id])
  return flags.get(id) ?? true
}

export async function setModuleEnabled(
  id: ModuleId,
  enabled: boolean,
  actor: SafeUser
): Promise<ModuleMutationResult> {
  if (
    !actor.isSuperAdmin &&
    !actor.permissions.includes("modules.manage")
  ) {
    return {
      success: false,
      message: "شما مجوز مدیریت ماژول‌ها را ندارید.",
    }
  }

  const definition = MODULE_MAP.get(id)

  if (!definition) {
    return { success: false, message: "ماژول معتبر نیست." }
  }

  const states = await getModuleStates()
  const byId = new Map(states.map((state) => [state.id, state]))
  const current = byId.get(id)

  if (!current) {
    return { success: false, message: "ماژول معتبر نیست." }
  }

  if (current.enabled === enabled) {
    return {
      success: true,
      message: enabled ? "ماژول از قبل فعال است." : "ماژول از قبل غیرفعال است.",
    }
  }

  if (enabled) {
    const disabledDependencies = definition.dependencies.filter(
      (dependency) => !byId.get(dependency)?.enabled
    )

    if (disabledDependencies.length > 0) {
      const names = disabledDependencies
        .map((dependency) => MODULE_MAP.get(dependency)?.title ?? dependency)
        .join("، ")

      return {
        success: false,
        message: `ابتدا ماژول‌های پیش‌نیاز را فعال کنید: ${names}`,
      }
    }
  } else {
    const enabledDependents = current.enabledDependents.filter(
      (dependent) => byId.get(dependent)?.enabled
    )

    if (enabledDependents.length > 0) {
      const names = enabledDependents
        .map((dependent) => MODULE_MAP.get(dependent)?.title ?? dependent)
        .join("، ")

      return {
        success: false,
        message: `ابتدا ماژول‌های وابسته را غیرفعال کنید: ${names}`,
      }
    }
  }

  await setModuleFlagsRepository({
    flags: [{ id, enabled }],
    actorId: actor.id,
  })

  return {
    success: true,
    message: enabled ? "ماژول فعال شد." : "ماژول غیرفعال شد. داده‌ها حفظ شدند.",
  }
}
