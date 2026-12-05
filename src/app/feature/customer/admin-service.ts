import { db } from "@/db"
import { adminLogs } from "@/db/schema"

import {
  adjustCustomerWalletRepository,
  createCustomerNoteRepository,
  deleteCustomerAddressRepository,
  deleteCustomerNoteRepository,
  getCustomerAccountRepository,
  getCustomerEmailConflictRepository,
  getCustomerNotesRepository,
  getWalletTransactionsRepository,
  saveCustomerAddressRepository,
  updateCustomerProfileRepository,
  type AddressInput,
} from "./admin-repository"
import type { CustomerMutationResult } from "./types"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function log(
  adminId: number,
  action: string,
  entityId: number,
  description: string,
  metadata?: unknown
) {
  db.insert(adminLogs)
    .values({
      adminId,
      action,
      entity: "customer",
      entityId,
      description,
      metadata: metadata ? JSON.stringify(metadata) : null,
    })
    .run()
}

export async function getCustomerAccountService(id: number) {
  if (!Number.isInteger(id) || id <= 0) return null
  return getCustomerAccountRepository(id)
}

export async function updateCustomerProfileService(
  id: number,
  input: { name: string; email: string; phone?: string | null },
  adminId: number
): Promise<CustomerMutationResult> {
  const name = String(input.name ?? "").trim()
  const email = String(input.email ?? "").trim().toLowerCase()
  const phone = String(input.phone ?? "").trim() || null

  if (!name) {
    return { success: false, message: "نام مشتری نمی‌تواند خالی باشد." }
  }

  if (name.length > 120) {
    return { success: false, message: "نام مشتری بیش از حد طولانی است." }
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, message: "ایمیل واردشده معتبر نیست." }
  }

  const customer = await getCustomerAccountRepository(id)

  if (!customer) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  const conflict = await getCustomerEmailConflictRepository(email, id)

  if (conflict) {
    return { success: false, message: "این ایمیل قبلاً برای حساب دیگری ثبت شده است." }
  }

  const updated = await updateCustomerProfileRepository(id, {
    name,
    email,
    phone,
  })

  if (!updated) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  log(
    adminId,
    "CUSTOMER_PROFILE_UPDATED",
    id,
    `اطلاعات حساب مشتری «${updated.name}» ویرایش شد.`,
    {
      before: { name: customer.name, email: customer.email, phone: customer.phone },
      after: updated,
    }
  )

  return { success: true, message: "اطلاعات مشتری ذخیره شد." }
}

/* ==========================================================================
   ADDRESSES
   ========================================================================== */

function normalizeAddress(input: AddressInput) {
  const city = String(input.city ?? "").trim()
  const street = String(input.street ?? "").trim()
  const postalCode = String(input.postalCode ?? "").trim()

  if (!city) {
    return { ok: false as const, message: "شهر را وارد کنید." }
  }

  if (!street) {
    return { ok: false as const, message: "نشانی را وارد کنید." }
  }

  if (!/^\d{10}$/.test(postalCode)) {
    return { ok: false as const, message: "کد پستی باید ۱۰ رقم باشد." }
  }

  return {
    ok: true as const,
    data: {
      id: input.id,
      city: city.slice(0, 100),
      street: street.slice(0, 500),
      postalCode,
      isDefault: Boolean(input.isDefault),
    },
  }
}

export async function saveCustomerAddressService(
  userId: number,
  input: AddressInput,
  adminId: number
): Promise<CustomerMutationResult> {
  const normalized = normalizeAddress(input)

  if (!normalized.ok) {
    return { success: false, message: normalized.message }
  }

  const customer = await getCustomerAccountRepository(userId)

  if (!customer) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  const saved = await saveCustomerAddressRepository(userId, normalized.data)

  if (!saved) {
    return { success: false, message: "آدرس پیدا نشد." }
  }

  log(
    adminId,
    input.id ? "CUSTOMER_ADDRESS_UPDATED" : "CUSTOMER_ADDRESS_CREATED",
    userId,
    `آدرس مشتری «${customer.name}» ${input.id ? "ویرایش" : "ثبت"} شد.`,
    { address: normalized.data }
  )

  return {
    success: true,
    message: input.id ? "آدرس ویرایش شد." : "آدرس ثبت شد.",
  }
}

export async function deleteCustomerAddressService(
  userId: number,
  addressId: number,
  adminId: number
): Promise<CustomerMutationResult> {
  const customer = await getCustomerAccountRepository(userId)

  if (!customer) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  const deleted = await deleteCustomerAddressRepository(userId, addressId)

  if (!deleted) {
    return { success: false, message: "آدرس پیدا نشد." }
  }

  log(
    adminId,
    "CUSTOMER_ADDRESS_DELETED",
    userId,
    `آدرس مشتری «${customer.name}» حذف شد.`,
    { addressId }
  )

  return { success: true, message: "آدرس حذف شد." }
}

/* ==========================================================================
   NOTES
   ========================================================================== */

export async function getCustomerNotesService(userId: number) {
  return getCustomerNotesRepository(userId)
}

export async function createCustomerNoteService(
  userId: number,
  noteText: string,
  adminId: number
): Promise<CustomerMutationResult> {
  const note = String(noteText ?? "").trim()

  if (!note) {
    return { success: false, message: "متن یادداشت خالی است." }
  }

  if (note.length > 2000) {
    return { success: false, message: "یادداشت بیش از حد طولانی است." }
  }

  const customer = await getCustomerAccountRepository(userId)

  if (!customer) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  const created = await createCustomerNoteRepository(userId, adminId, note)

  log(
    adminId,
    "CUSTOMER_NOTE_CREATED",
    userId,
    `یادداشت داخلی برای مشتری «${customer.name}» ثبت شد.`,
    { noteId: created.id }
  )

  return { success: true, message: "یادداشت ثبت شد." }
}

export async function deleteCustomerNoteService(
  userId: number,
  noteId: number,
  adminId: number
): Promise<CustomerMutationResult> {
  const deleted = await deleteCustomerNoteRepository(userId, noteId)

  if (!deleted) {
    return { success: false, message: "یادداشت پیدا نشد." }
  }

  log(
    adminId,
    "CUSTOMER_NOTE_DELETED",
    userId,
    `یادداشت داخلی مشتری حذف شد.`,
    { noteId }
  )

  return { success: true, message: "یادداشت حذف شد." }
}

/* ==========================================================================
   WALLET
   ========================================================================== */

export async function getWalletHistoryService(userId: number) {
  return getWalletTransactionsRepository(userId)
}

export async function adjustCustomerWalletService(
  userId: number,
  input: { amount: number; reason: string },
  adminId: number
): Promise<CustomerMutationResult> {
  const amount = Number(input.amount)
  const reason = String(input.reason ?? "").trim()

  if (!Number.isInteger(amount) || amount === 0) {
    return {
      success: false,
      message: "مبلغ باید یک عدد صحیح و غیرصفر (تومان) باشد.",
    }
  }

  if (reason.length < 3) {
    return { success: false, message: "دلیل تعدیل کیف پول را وارد کنید." }
  }

  if (reason.length > 300) {
    return { success: false, message: "دلیل تعدیل بیش از حد طولانی است." }
  }

  const customer = await getCustomerAccountRepository(userId)

  if (!customer) {
    return { success: false, message: "مشتری پیدا نشد." }
  }

  const result = await adjustCustomerWalletRepository(
    userId,
    amount,
    reason,
    adminId
  )

  if (!result.ok) {
    return {
      success: false,
      message:
        result.reason === "insufficient"
          ? "موجودی کیف پول برای این برداشت کافی نیست."
          : "مشتری پیدا نشد.",
    }
  }

  log(
    adminId,
    "CUSTOMER_WALLET_ADJUSTED",
    userId,
    `کیف پول مشتری «${customer.name}» به مبلغ ${amount} تومان تعدیل شد.`,
    {
      amount,
      reason,
      before: result.previousBalance,
      after: result.balanceAfter,
      entryId: result.entryId,
    }
  )

  return {
    success: true,
    message: `کیف پول به‌روزرسانی شد. موجودی جدید: ${result.balanceAfter.toLocaleString(
      "fa-IR"
    )} تومان`,
  }
}
