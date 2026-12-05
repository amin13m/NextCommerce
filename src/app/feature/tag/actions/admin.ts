"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  deleteTagService,
  mergeTagsService,
  renameTagService,
} from "../admin-service"
import type { TagAdminMutationResult } from "../admin-types"

function revalidateTags() {
  revalidatePath("/admin/tags")
  revalidatePath("/admin/products")
  revalidatePath("/products")
}

export async function renameTagAction(
  id: number,
  name: string
): Promise<TagAdminMutationResult> {
  const admin = await requirePermission("tags.manage")
  const result = await renameTagService(id, name, admin.id)

  if (result.success) revalidateTags()

  return result
}

export async function mergeTagsAction(
  sourceId: number,
  targetId: number
): Promise<TagAdminMutationResult> {
  const admin = await requirePermission("tags.manage")
  const result = await mergeTagsService(sourceId, targetId, admin.id)

  if (result.success) revalidateTags()

  return result
}

export async function deleteTagAction(
  id: number
): Promise<TagAdminMutationResult> {
  const admin = await requirePermission("tags.manage")
  const result = await deleteTagService(id, admin.id)

  if (result.success) revalidateTags()

  return result
}
