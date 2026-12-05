import { notFound } from "next/navigation"

import { isModuleEnabled } from "./service"
import type { ModuleId } from "./types"

/**
 * Server-side availability guard. Hiding a navigation item is not enough:
 * pages of a disabled module must not be reachable by direct URL either.
 */
export async function assertModuleEnabled(id: ModuleId): Promise<void> {
  if (!(await isModuleEnabled(id))) {
    notFound()
  }
}
