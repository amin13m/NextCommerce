import { getCart } from "@/app/feature/cart/service"
import { createOnlinePaymentIntent } from "@/app/feature/payment/service"
import { getPaymentProvider } from "@/app/feature/payment/providers"
import { validateCouponForCheckout } from "@/app/feature/coupon/service"
import {
  getAddress,
  getCodProfileRequirements,
} from "@/app/feature/profile/service"
import {
  assertPaymentMethodAvailable,
  getGeneralSettings,
  getOrderSettings,
} from "@/app/feature/settings/service"

import {
  cancelCustomerOrderRepository,
  confirmCustomerReceiptRepository,
  createOrderFromCartRepository,
  getCustomerOrderDetailRepository,
  getCustomerOrderForCancellationRepository,
  getCustomerOrdersRepository,
  getCustomerOrderStatsRepository,
  type OrderPaymentIntent,
} from "./customer-repository"
import { placeOrderSchema } from "./schema"
import {
  ORDER_STATUSES,
  type CustomerOrderDetail,
  type CustomerOrderListItem,
  type CustomerOrderListResult,
  type CustomerOrderQuery,
  type CustomerOrderStats,
  type OrderStatus,
  type PlaceOrderResult,
} from "./types"

function toStatus(value: string | null | undefined): OrderStatus {
  return (value ?? "pending") as OrderStatus
}

export async function getCustomerOrders(
  userId: number,
  query: CustomerOrderQuery
): Promise<CustomerOrderListResult> {
  const { rows, total, page, pageSize } =
    await getCustomerOrdersRepository(userId, query)

  const items: CustomerOrderListItem[] = rows.map((row) => ({
    id: row.id,
    total: row.total,
    status: toStatus(row.status),
    paymentStatus: (row.paymentStatus ?? null) as CustomerOrderListItem["paymentStatus"],
    createdAt: row.createdAt,
    itemCount: Number(row.itemCount ?? 0),
  }))

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
  }
}

export async function getCustomerOrderDetail(
  userId: number,
  orderId: number
): Promise<CustomerOrderDetail | null> {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return null
  }

  const [result, orderSettings] = await Promise.all([
    getCustomerOrderDetailRepository(userId, orderId),
    getOrderSettings(),
  ])

  if (!result) {
    return null
  }

  const row = result.row
  const city = row.shippingCity ?? row.addressCity
  const street = row.shippingStreet ?? row.addressStreet
  const postalCode = row.shippingPostalCode ?? row.addressPostalCode
  const status = toStatus(row.status)
  const paymentStatus = (row.paymentStatus ??
    null) as CustomerOrderDetail["paymentStatus"]

  return {
    id: row.id,
    total: row.total,
    status,
    paymentStatus,
    createdAt: row.createdAt,
    itemCount: result.itemCount,
    address:
      city && street && postalCode
        ? { city, street, postalCode }
        : null,
    items: result.items.map((item) => ({
      ...item,
      lineTotal: item.unitPrice * item.quantity,
    })),
    paymentMethod: row.paymentMethod,
    paymentGateway: result.payment?.gateway ?? null,
    paymentReference: result.payment?.authority ?? null,
    paymentTransactionId: result.payment?.transactionId ?? null,
    paymentCollectedAt: result.payment?.collectedAt ?? null,
    customerConfirmedAt: row.customerConfirmedAt,
    customerConfirmedByName:
      row.customerConfirmedAt && row.customerConfirmedBy === userId
        ? "شما"
        : row.customerConfirmedAt
          ? "مشتری"
          : null,
    canPayOnline:
      result.payment?.gateway === "mock" &&
      result.payment?.status === "pending" &&
      status === "pending",
    canCancel:
      orderSettings.customerCancellationEnabled &&
      ["pending", "paid", "processing"].includes(status),
    canConfirmReceipt: status === "delivered" && !row.customerConfirmedAt,
    history: result.history.map((entry) => ({
      ...entry,
      eventType: entry.eventType as "status_change" | "customer_confirmation",
      changedByName:
        entry.changedBy === userId
          ? "شما"
          : entry.changedBy
            ? "تیم پشتیبانی"
            : null,
      fromStatus: entry.fromStatus
        ? toStatus(entry.fromStatus)
        : null,
      toStatus: toStatus(entry.toStatus),
    })),
  }
}

export async function getCustomerOrderStats(
  userId: number
): Promise<CustomerOrderStats> {
  const rows = await getCustomerOrderStatsRepository(userId)

  const statusCounts = Object.fromEntries(
    ORDER_STATUSES.map((status) => [status, 0])
  ) as Record<OrderStatus, number>

  let orderCount = 0
  let totalSpent = 0

  for (const row of rows) {
    const status = toStatus(row.status)
    const count = Number(row.count ?? 0)

    statusCounts[status] += count
    orderCount += count

    if (
      status === "paid" ||
      status === "processing" ||
      status === "shipped" ||
      status === "delivered"
    ) {
      totalSpent += Number(row.total ?? 0)
    }
  }

  return { orderCount, totalSpent, statusCounts }
}

export async function placeOrder(
  userId: number,
  input: unknown
): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "آدرس انتخاب‌شده معتبر نیست." }
  }

  const general = await getGeneralSettings()

  if (!general.storeOpen) {
    return {
      success: false,
      message: general.storeClosedMessage,
    }
  }

  const address = await getAddress(userId, parsed.data.addressId)

  if (!address) {
    return {
      success: false,
      message: "آدرس انتخاب‌شده برای حساب شما پیدا نشد.",
    }
  }

  const cart = await getCart(userId)

  if (!cart || cart.items.length === 0) {
    return { success: false, message: "سبد خرید شما خالی است." }
  }

  if (cart.unavailableCount > 0) {
    return {
      success: false,
      message:
        "برخی از محصولات سبد خرید موجود نیستند. ابتدا آن‌ها را حذف کنید.",
    }
  }

  /*
   * The checkout UI reflects the settings, but a direct Server Action call is
   * still validated here. Disabled methods and amount limits are enforced
   * before any payment intent or order row is created.
   */
  const paymentAvailability = await assertPaymentMethodAvailable(
    parsed.data.paymentMethod,
    cart.total
  )

  if (!paymentAvailability.ok) {
    return {
      success: false,
      message: paymentAvailability.message,
    }
  }

  if (parsed.data.paymentMethod === "cod") {
    const requirements = await getCodProfileRequirements(
      userId,
      parsed.data.addressId
    )

    if (!requirements.complete) {
      const missing = requirements.missing.join("، ")

      return {
        success: false,
        message: `برای پرداخت در محل، اطلاعات زیر را کامل کنید: ${missing}`,
        missingFields: requirements.missing,
        redirectTo: `/profile?next=${encodeURIComponent(
          "/checkout"
        )}&reason=cod`,
      }
    }
  }

  const lines = cart.items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
  }))

  let payableTotal = cart.total

  if (parsed.data.couponCode) {
    const coupon = await validateCouponForCheckout(
      parsed.data.couponCode,
      userId,
      cart.total
    )

    if (!coupon.ok) {
      return { success: false, message: coupon.message }
    }

    payableTotal = coupon.total
  }

  let paymentIntent: OrderPaymentIntent = { method: "cod" }

  if (parsed.data.paymentMethod === "online") {
    let intent

    try {
      intent = await createOnlinePaymentIntent(
        payableTotal,
        "پرداخت سفارش فروشگاه"
      )
    } catch {
      return {
        success: false,
        message:
          "ایجاد نشست پرداخت ممکن نشد. لطفاً دوباره تلاش کنید یا پرداخت در محل را انتخاب کنید.",
      }
    }

    paymentIntent = {
      method: "online",
      reference: intent.reference,
      expiresAt: intent.expiresAt,
      metadata: intent.metadata,
      gateway: "mock",
    }
  }

  const result = createOrderFromCartRepository(
    userId,
    address,
    lines,
    paymentIntent,
    parsed.data.couponCode
  )

  if (!result.success) return result

  return {
    success: true,
    orderId: result.orderId,
    redirectTo:
      paymentIntent.method === "online"
        ? `/payment/mock/${encodeURIComponent(paymentIntent.reference)}`
        : undefined,
  }
}

/* ==========================================================================
   CANCELLATION
   ========================================================================== */

export async function cancelCustomerOrder(
  userId: number,
  orderId: number
): Promise<PlaceOrderResult> {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { success: false, message: "شناسه سفارش معتبر نیست." }
  }

  const orderSettings = await getOrderSettings()

  if (!orderSettings.customerCancellationEnabled) {
    return {
      success: false,
      message:
        "لغو سفارش توسط مشتری در حال حاضر توسط مدیر فروشگاه غیرفعال شده است.",
    }
  }

  const order = await getCustomerOrderForCancellationRepository(
    userId,
    orderId
  )

  if (!order) {
    return { success: false, message: "سفارش پیدا نشد." }
  }

  const status = toStatus(order.status)

  if (status === "canceled") {
    return { success: false, message: "این سفارش قبلاً لغو شده است." }
  }

  if (!["pending", "paid", "processing"].includes(status)) {
    return {
      success: false,
      message: "این سفارش پس از ارسال قابل لغو نیست.",
    }
  }

  let paymentRefunded = false

  if (
    order.paymentStatus === "success" &&
    order.paymentGateway &&
    order.paymentGateway !== "cod"
  ) {
    const provider = getPaymentProvider(order.paymentGateway)

    if (!provider) {
      return {
        success: false,
        message: "درگاه پرداخت این سفارش از بازگشت وجه پشتیبانی نمی‌کند.",
      }
    }

    const refund = await provider
      .refund({
        reference: order.paymentReference ?? "",
        amount: order.paymentAmount ?? order.total,
        transactionId: order.paymentTransactionId,
      })
      .catch(() => ({
        success: false as const,
        responseCode: "REFUND_PROVIDER_ERROR",
        message: "ارتباط با درگاه برای بازگشت وجه برقرار نشد.",
      }))

    if (!refund.success) {
      return { success: false, message: refund.message }
    }

    paymentRefunded = true
  }

  const result = cancelCustomerOrderRepository(userId, orderId, {
    paymentRefunded,
  })

  if (!result.success) {
    return { success: false, message: result.message }
  }

  return { success: true, orderId }
}

/* ==========================================================================
   RECEIPT CONFIRMATION
   ========================================================================== */

/**
 * The customer confirms receipt of a delivered order. Ownership, eligibility
 * and idempotency are all enforced inside the repository transaction. For COD
 * this records no money at all; collection stays an independent admin action.
 */
export async function confirmCustomerOrderReceipt(
  userId: number,
  orderId: number
): Promise<PlaceOrderResult> {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return { success: false, message: "شناسه سفارش معتبر نیست." }
  }

  const result = await confirmCustomerReceiptRepository(userId, orderId)

  if (!result.success) {
    return { success: false, message: result.message }
  }

  return { success: true, orderId }
}
