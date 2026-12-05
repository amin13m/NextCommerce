"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  deleteBrandService,
  renameBrandService,
} from "./service"
import type { BrandMutationResult } from "./types"

export async function renameBrandAction(
  from: string,
  to: string
): Promise<BrandMutationResult> {
  const admin = await requirePermission("brands.update")
  const result = await renameBrandService(from, to, admin.id)

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/brands")
    revalidatePath("/admin/products")
  }

  return result
}

export async function deleteBrandAction(
  name: string
): Promise<BrandMutationResult> {
  const admin = await requirePermission("brands.delete")
  const result = await deleteBrandService(name, admin.id)

  if (result.success) {
    revalidatePath("/admin")
    revalidatePath("/admin/brands")
    revalidatePath("/admin/products")
  }

  return result
}
