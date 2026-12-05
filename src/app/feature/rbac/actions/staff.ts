"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { assignStaffRoles, setStaffActive } from "../service"
import type { RoleUserState } from "../types"

export async function assignStaffRolesAction(
  _prevState: RoleUserState,
  formData: FormData
): Promise<RoleUserState> {
  const actor = await requirePermission("staff.manage")

  const userId = Number(formData.get("userId"))
  const roleIds = Array.from(
    new Set(
      formData
        .getAll("roleIds")
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0)
    )
  )

  const result = await assignStaffRoles(
    { userId, roleIds },
    actor
  )

  if (result.success) {
    revalidatePath("/admin/staff")
    revalidatePath(`/admin/staff/${userId}`)
    revalidatePath("/admin")
    revalidatePath("/", "layout")
  }

  return result
}

export async function setStaffActiveAction(
  userId: number,
  isActive: boolean
): Promise<RoleUserState> {
  const actor = await requirePermission("staff.manage")

  const result = await setStaffActive(
    { userId, isActive },
    actor
  )

  if (result.success) {
    revalidatePath("/admin/staff")
    revalidatePath(`/admin/staff/${userId}`)
    revalidatePath("/admin")
    revalidatePath("/", "layout")
  }

  return result
}
