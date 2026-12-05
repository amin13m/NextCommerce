import { db } from "@/db"
import { adminLogs, staffProfiles } from "@/db/schema"
import { eq } from "drizzle-orm"

import { customerStatusSchema } from "./schema"
import {
  getCustomerByIdRepository,
  getCustomersRepository,
  setCustomerActiveRepository,
} from "./repository"
import {
  getCustomerNotesRepository,
  getWalletTransactionsRepository,
} from "./admin-repository"
import type {
  AdminCustomerDetail,
  AdminCustomerListResult,
  CustomerListQuery,
  CustomerMutationResult,
} from "./types"
import type { OrderStatus } from "../order/types"

/* ==========================================================================
   LIST
   ========================================================================== */

export async function getAdminCustomers(
  query: CustomerListQuery
): Promise<AdminCustomerListResult> {
  const { rows, total, page, pageSize } =
    await getCustomersRepository(query)

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      isActive: Boolean(row.isActive),
      createdAt: row.createdAt ?? null,
      orderCount: Number(row.orderCount),
      totalSpent: Number(row.totalSpent),
      lastOrderAt:
        row.lastOrderAt === null
          ? null
          : new Date(Number(row.lastOrderAt) * 1000),
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

/* ==========================================================================
   DETAIL
   ========================================================================== */

export async function getAdminCustomerDetail(
  id: number
): Promise<AdminCustomerDetail | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null
  }

  const result = await getCustomerByIdRepository(id)

  if (!result) {
    return null
  }

  const [notes, walletTransactions] = await Promise.all([
    getCustomerNotesRepository(id),
    getWalletTransactionsRepository(id),
  ])

  return {
    id: result.row.id,
    name: result.row.name,
    email: result.row.email,
    phone: result.row.phone ?? null,
    isActive: Boolean(result.row.isActive),
    createdAt: result.row.createdAt ?? null,
    orderCount: Number(result.row.orderCount),
    totalSpent: Number(result.row.totalSpent),
    lastOrderAt:
      result.row.lastOrderAt === null
        ? null
        : new Date(Number(result.row.lastOrderAt) * 1000),
    wallet: Number(result.row.wallet),
    addressCount: result.addresses.length,
    paidOrders: Number(result.row.paidOrders),
    canceledOrders: Number(result.row.canceledOrders),
    addresses: result.addresses.map((address) => ({
      ...address,
      isDefault: Boolean(address.isDefault),
    })),
    orders: result.orders.map((order) => ({
      id: order.id,
      total: Number(order.total),
      status: (order.status ?? "pending") as OrderStatus,
      createdAt: order.createdAt ?? null,
      itemCount: Number(order.itemCount),
    })),
    notes: notes.map((note) => ({
      id: note.id,
      note: note.note,
      createdAt: note.createdAt ?? null,
      authorName: note.authorName,
    })),
    walletTransactions: walletTransactions.map((entry) => ({
      id: entry.id,
      amount: Number(entry.amount),
      balanceAfter: Number(entry.balanceAfter),
      reason: entry.reason,
      sourceType: entry.sourceType,
      createdAt: entry.createdAt ?? null,
      actorName: entry.actorName,
    })),
  }
}

/* ==========================================================================
   ACTIVATION
   ========================================================================== */

export async function setCustomerActiveService(
  input: unknown,
  adminId: number
): Promise<CustomerMutationResult> {
  const parsed = customerStatusSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message: "اطلاعات ارسال‌شده معتبر نیست.",
    }
  }

  const { id, isActive } = parsed.data

  /**
   * Staff access is managed exclusively from /admin/staff so the last super
   * admin cannot be locked out through the customer screen.
   */
  const activeStaff = await db
    .select({ userId: staffProfiles.userId })
    .from(staffProfiles)
    .where(eq(staffProfiles.userId, id))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (activeStaff) {
    return {
      success: false,
      message:
        "این حساب به عنوان کارمند ثبت شده است. وضعیت دسترسی را از بخش کارکنان مدیریت کنید.",
    }
  }

  const customer = await setCustomerActiveRepository(id, isActive)

  if (!customer) {
    return {
      success: false,
      message: "مشتری موردنظر پیدا نشد.",
    }
  }

  db.insert(adminLogs)
    .values({
      adminId,
      action: isActive
        ? "CUSTOMER_ACTIVATED"
        : "CUSTOMER_DEACTIVATED",
      entity: "customer",
      entityId: id,
      description: `حساب مشتری «${customer.name}» ${
        isActive ? "فعال" : "غیرفعال"
      } شد.`,
      metadata: JSON.stringify({
        after: { isActive },
      }),
    })
    .run()

  return {
    success: true,
    message: isActive
      ? "حساب مشتری فعال شد."
      : "حساب مشتری غیرفعال شد.",
  }
}
