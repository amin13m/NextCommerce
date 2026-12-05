"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  cleanupOrphanMediaService,
  deleteMediaService,
  uploadMediaService,
} from "../admin-service"
import type { MediaMutationResult } from "../admin-types"

function revalidateMedia() {
  revalidatePath("/admin/media")
  revalidatePath("/admin/products")
  revalidatePath("/admin/brands")
  revalidatePath("/admin/content")
}

export async function uploadLibraryMediaAction(
  _prev: MediaMutationResult,
  formData: FormData
): Promise<MediaMutationResult> {
  const admin = await requirePermission("media.upload")

  const result = await uploadMediaService(
    {
      file: formData.get("file"),
      mediaType: String(formData.get("mediaType") ?? "product_image"),
    },
    admin.id
  )

  if (result.success) {
    revalidateMedia()
  }

  return result
}

export async function deleteLibraryMediaAction(
  mediaId: number
): Promise<MediaMutationResult> {
  const admin = await requirePermission("media.delete")
  const result = await deleteMediaService(mediaId, admin.id)

  if (result.success) {
    revalidateMedia()
  }

  return result
}

export async function cleanupOrphansAction(): Promise<MediaMutationResult> {
  const admin = await requirePermission("media.delete")
  const result = await cleanupOrphanMediaService(admin.id)

  if (result.success) {
    revalidateMedia()
  }

  return result
}
