"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { cleanupAuditLogs } from "../service"
import type { AuditCleanupState } from "../types"

export async function cleanupAuditLogsAction(
  _prevState: AuditCleanupState,
  formData: FormData
): Promise<AuditCleanupState> {
  const admin = await requirePermission("audit.cleanup")

  const result = await cleanupAuditLogs(
    {
      cutoff: formData.get("cutoff"),
      note: formData.get("note") ?? undefined,
      confirm: formData.get("confirm"),
    },
    admin.id
  )

  if (result.success) {
    revalidatePath("/admin/audit-logs")
    revalidatePath("/admin")
  }

  return result
}
