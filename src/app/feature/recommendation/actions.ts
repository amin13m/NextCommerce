"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  getDirtyCount,
  getStaleSourceIds,
  getMissingRecommendationSourceIds,
} from "./repository"

import { runCleanup } from "./service"

import {
  processDirtyProducts,
  processStaleProducts,
  processMissingProducts,
  processSpecificProduct,
  processAllProducts,
} from "./service"

export type RecommendationAdminStatus = {
  dirtyCount: number
  staleCount: number
  missingCount: number
}

export async function getRecommendationAdminStatus(): Promise<RecommendationAdminStatus> {
  await requirePermission("products.update")

  const [dirtyCount, staleIds, missingIds] = await Promise.all([
    getDirtyCount(),
    getStaleSourceIds(100000),
    getMissingRecommendationSourceIds(100000),
  ])

  return {
    dirtyCount,
    staleCount: staleIds.length,
    missingCount: missingIds.length,
  }
}

export async function processDirtyRecommendationsAction(_formData?: FormData) {
  await requirePermission("products.update")
  const result = await processDirtyProducts(25)
  revalidatePath("/admin/products")
  return result
}

export async function processStaleRecommendationsAction(_formData?: FormData) {
  await requirePermission("products.update")
  const result = await processStaleProducts(25)
  revalidatePath("/admin/products")
  return result
}

export async function processMissingRecommendationsAction(_formData?: FormData) {
  await requirePermission("products.update")
  const result = await processMissingProducts(25)
  revalidatePath("/admin/products")
  return result
}

export async function processProductRecommendationAction(
  input: number | FormData
) {
  await requirePermission("products.update")
  const productId =
    typeof input === "number"
      ? input
      : Number((input as FormData).get("productId"))
  const result = await processSpecificProduct(productId)
  revalidatePath("/admin/products")
  return result
}

export async function processAllRecommendationsAction(_formData?: FormData) {
  await requirePermission("products.update")
  const result = await processAllProducts(25)
  revalidatePath("/admin/products")
  return result
}

export async function cleanupRecommendationsAction(_formData?: FormData) {
  await requirePermission("products.update")
  const removed = await runCleanup()
  revalidatePath("/admin/products")
  return { removed }
}