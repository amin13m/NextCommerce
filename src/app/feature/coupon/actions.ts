"use server"

import { revalidatePath } from "next/cache"

import { requirePermission, requireUser } from "@/app/feature/auth/auth"

import {
  createCouponService,
  setCouponActiveService,
  updateCouponService,
  validateCouponForCheckout,
} from "./service"
import type {
  CouponMutationResult,
  CouponValidationResult,
} from "./types"

function couponInputFromForm(formData: FormData) {
  const maxUsageRaw = String(formData.get("maxUsage") ?? "").trim()

  return {
    id: formData.get("id") ? Number(formData.get("id")) : undefined,
    code: String(formData.get("code") ?? ""),
    description: String(formData.get("description") ?? "") || null,
    percent: Number(formData.get("percent") ?? 0),
    fixedAmount: Number(formData.get("fixedAmount") ?? 0),
    maxDiscountAmount: String(formData.get("maxDiscountAmount") ?? "").trim() === ""
      ? null
      : Number(formData.get("maxDiscountAmount")),
    minOrderAmount: Number(formData.get("minOrderAmount") ?? 0),
    maxUsage: maxUsageRaw === "" ? null : Number(maxUsageRaw),
    perUserLimit: Number(formData.get("perUserLimit") ?? 1),
    isActive: formData.get("isActive") === "on",
    startsAt: String(formData.get("startsAt") ?? "") || null,
    expiresAt: String(formData.get("expiresAt") ?? "") || null,
  }
}

export async function createCouponAction(
  _prev: CouponMutationResult,
  formData: FormData
): Promise<CouponMutationResult> {
  const admin = await requirePermission("discounts.manage")
  const result = await createCouponService(
    couponInputFromForm(formData),
    admin.id
  )

  if (result.success) {
    revalidatePath("/admin/discounts")
    revalidatePath("/admin/discounts/new")
  }

  return result
}

export async function updateCouponAction(
  _prev: CouponMutationResult,
  formData: FormData
): Promise<CouponMutationResult> {
  const admin = await requirePermission("discounts.manage")
  const result = await updateCouponService(
    couponInputFromForm(formData),
    admin.id
  )

  if (result.success) {
    revalidatePath("/admin/discounts")
    revalidatePath(`/admin/discounts/${formData.get("id")}`)
    revalidatePath(`/admin/discounts/${formData.get("id")}/edit`)
  }

  return result
}

export async function setCouponActiveAction(
  id: number,
  isActive: boolean
): Promise<CouponMutationResult> {
  const admin = await requirePermission("discounts.manage")
  const result = await setCouponActiveService(id, isActive, admin.id)

  if (result.success) {
    revalidatePath("/admin/discounts")
    revalidatePath(`/admin/discounts/${id}`)
  }

  return result
}

/**
 * Storefront coupon preview. The authoritative re-validation happens again
 * inside the order transaction.
 */
export async function applyCouponAction(
  code: string,
  subtotal: number
): Promise<CouponValidationResult> {
  const user = await requireUser("/checkout")
  return validateCouponForCheckout(code, user.id, subtotal)
}
