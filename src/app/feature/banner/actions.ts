"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  createBannerService,
  deleteBannerService,
  setBannerActiveService,
  updateBannerService,
} from "./service"
import type { BannerInput, BannerMutationResult } from "./types"

function dateOrNull(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string" || !value.trim()) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function inputFromForm(formData: FormData): BannerInput {
  const media = String(formData.get("mediaId") ?? "").trim()
  const sort = Number(formData.get("sortOrder") ?? 0)

  return {
    id: formData.get("id") ? Number(formData.get("id")) : undefined,
    title: String(formData.get("title") ?? ""),
    subtitle: String(formData.get("subtitle") ?? "") || null,
    mediaId: media ? Number(media) : null,
    imageUrl: String(formData.get("imageUrl") ?? "") || null,
    linkUrl: String(formData.get("linkUrl") ?? "") || null,
    placement:
      formData.get("placement") === "hero" ? "hero" : "promotional",
    sortOrder: Number.isFinite(sort) ? sort : 0,
    isActive: formData.get("isActive") === "on",
    startsAt: dateOrNull(formData.get("startsAt")),
    endsAt: dateOrNull(formData.get("endsAt")),
  }
}

function revalidateBanners() {
  revalidatePath("/admin/content")
  revalidatePath("/")
}

export async function createBannerAction(
  _prev: BannerMutationResult,
  formData: FormData
): Promise<BannerMutationResult> {
  const admin = await requirePermission("content.manage")
  const result = await createBannerService(inputFromForm(formData), admin.id)

  if (result.success) revalidateBanners()

  return result
}

export async function updateBannerAction(
  _prev: BannerMutationResult,
  formData: FormData
): Promise<BannerMutationResult> {
  const admin = await requirePermission("content.manage")
  const result = await updateBannerService(inputFromForm(formData), admin.id)

  if (result.success) {
    revalidateBanners()
    revalidatePath(`/admin/content/${formData.get("id")}/edit`)
  }

  return result
}

export async function setBannerActiveAction(
  id: number,
  isActive: boolean
): Promise<BannerMutationResult> {
  const admin = await requirePermission("content.manage")
  const result = await setBannerActiveService(id, isActive, admin.id)

  if (result.success) revalidateBanners()

  return result
}

export async function deleteBannerAction(
  id: number
): Promise<BannerMutationResult> {
  const admin = await requirePermission("content.manage")
  const result = await deleteBannerService(id, admin.id)

  if (result.success) revalidateBanners()

  return result
}
