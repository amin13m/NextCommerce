"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  createBrandAdminService,
  deleteBrandAdminService,
  setBrandActiveAdminService,
  updateBrandAdminService,
} from "../admin-service"
import type {
  BrandAdminInput,
  BrandAdminMutationResult,
} from "../types"

function brandInputFromForm(formData: FormData): BrandAdminInput {
  const logo = String(formData.get("logoMediaId") ?? "").trim()

  return {
    id: formData.get("id") ? Number(formData.get("id")) : undefined,
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    description: String(formData.get("description") ?? "") || null,
    website: String(formData.get("website") ?? "") || null,
    logoMediaId: logo ? Number(logo) : null,
    seoTitle: String(formData.get("seoTitle") ?? "") || null,
    seoDescription: String(formData.get("seoDescription") ?? "") || null,
    isActive: formData.get("isActive") === "on",
  }
}

function revalidateBrands() {
  revalidatePath("/admin/brands")
  revalidatePath("/admin/products")
  revalidatePath("/products")
}

export async function createBrandAdminAction(
  _prev: BrandAdminMutationResult,
  formData: FormData
): Promise<BrandAdminMutationResult> {
  const admin = await requirePermission("brands.create")
  const result = await createBrandAdminService(
    brandInputFromForm(formData),
    admin.id
  )

  if (result.success) revalidateBrands()

  return result
}

export async function updateBrandAdminAction(
  _prev: BrandAdminMutationResult,
  formData: FormData
): Promise<BrandAdminMutationResult> {
  const admin = await requirePermission("brands.update")
  const result = await updateBrandAdminService(
    brandInputFromForm(formData),
    admin.id
  )

  if (result.success) {
    revalidateBrands()
    revalidatePath(`/admin/brands/${formData.get("id")}`)
  }

  return result
}

export async function setBrandActiveAdminAction(
  id: number,
  isActive: boolean
): Promise<BrandAdminMutationResult> {
  const admin = await requirePermission("brands.update")
  const result = await setBrandActiveAdminService(id, isActive, admin.id)

  if (result.success) revalidateBrands()

  return result
}

export async function deleteBrandAdminAction(
  id: number
): Promise<BrandAdminMutationResult> {
  const admin = await requirePermission("brands.delete")
  const result = await deleteBrandAdminService(id, admin.id)

  if (result.success) revalidateBrands()

  return result
}
