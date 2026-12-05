"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  adjustCustomerWalletService,
  createCustomerNoteService,
  deleteCustomerAddressService,
  deleteCustomerNoteService,
  saveCustomerAddressService,
  updateCustomerProfileService,
} from "../admin-service"
import type { CustomerMutationResult } from "../types"

function revalidateCustomer(id: number) {
  revalidatePath("/admin/customers")
  revalidatePath(`/admin/customers/${id}`)
}

export async function updateCustomerProfileAction(
  _prev: CustomerMutationResult,
  formData: FormData
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.update")
  const id = Number(formData.get("id"))

  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "شناسه مشتری معتبر نیست." }
  }

  const result = await updateCustomerProfileService(
    id,
    {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? "") || null,
    },
    admin.id
  )

  if (result.success) revalidateCustomer(id)

  return result
}

export async function saveCustomerAddressAction(
  _prev: CustomerMutationResult,
  formData: FormData
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.update")
  const userId = Number(formData.get("userId"))
  const rawId = formData.get("addressId")

  if (!Number.isInteger(userId) || userId <= 0) {
    return { success: false, message: "شناسه مشتری معتبر نیست." }
  }

  const result = await saveCustomerAddressService(
    userId,
    {
      id: rawId ? Number(rawId) : undefined,
      city: String(formData.get("city") ?? ""),
      street: String(formData.get("street") ?? ""),
      postalCode: String(formData.get("postalCode") ?? ""),
      isDefault: formData.get("isDefault") === "on",
    },
    admin.id
  )

  if (result.success) revalidateCustomer(userId)

  return result
}

export async function deleteCustomerAddressAction(
  userId: number,
  addressId: number
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.update")
  const result = await deleteCustomerAddressService(
    userId,
    addressId,
    admin.id
  )

  if (result.success) revalidateCustomer(userId)

  return result
}

export async function createCustomerNoteAction(
  userId: number,
  note: string
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.update")
  const result = await createCustomerNoteService(userId, note, admin.id)

  if (result.success) revalidateCustomer(userId)

  return result
}

export async function deleteCustomerNoteAction(
  userId: number,
  noteId: number
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.update")
  const result = await deleteCustomerNoteService(userId, noteId, admin.id)

  if (result.success) revalidateCustomer(userId)

  return result
}

export async function adjustCustomerWalletAction(
  _prev: CustomerMutationResult,
  formData: FormData
): Promise<CustomerMutationResult> {
  const admin = await requirePermission("customers.wallet")
  const userId = Number(formData.get("userId"))

  if (!Number.isInteger(userId) || userId <= 0) {
    return { success: false, message: "شناسه مشتری معتبر نیست." }
  }

  const result = await adjustCustomerWalletService(
    userId,
    {
      amount: Number(formData.get("amount")),
      reason: String(formData.get("reason") ?? ""),
    },
    admin.id
  )

  if (result.success) revalidateCustomer(userId)

  return result
}
