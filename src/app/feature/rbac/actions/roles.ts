"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import { createRole, deleteRole, updateRole } from "../service"
import type { RolePermissionState } from "../types"

function readPermissionIds(formData: FormData): number[] {
  return Array.from(
    new Set(
      formData
        .getAll("permissionIds")
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0)
    )
  )
}

export async function createRoleAction(
  _prevState: RolePermissionState,
  formData: FormData
): Promise<RolePermissionState> {
  const actor = await requirePermission("roles.manage")

  const result = await createRole(
    {
      key: formData.get("key"),
      name: formData.get("name"),
      description: formData.get("description") || undefined,
      permissionIds: readPermissionIds(formData),
    },
    actor
  )

  if (result.success) {
    revalidatePath("/admin/settings/roles")
    revalidatePath("/admin")
  }

  return result
}

export async function updateRoleAction(
  _prevState: RolePermissionState,
  formData: FormData
): Promise<RolePermissionState> {
  const actor = await requirePermission("roles.manage")

  const id = Number(formData.get("id"))

  const result = await updateRole(
    id,
    {
      key: formData.get("key"),
      name: formData.get("name"),
      description: formData.get("description") || undefined,
      permissionIds: readPermissionIds(formData),
    },
    actor
  )

  if (result.success) {
    revalidatePath("/admin/settings/roles")
    revalidatePath(`/admin/settings/roles/${id}`)
    revalidatePath("/admin")
    revalidatePath("/", "layout")
  }

  return result
}

export async function deleteRoleAction(
  id: number
): Promise<RolePermissionState> {
  const actor = await requirePermission("roles.manage")

  const result = await deleteRole(id, actor)

  if (result.success) {
    revalidatePath("/admin/settings/roles")
    revalidatePath("/admin")
  }

  return result
}
