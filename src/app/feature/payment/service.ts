import {
  refundPaymentRepository,
  finalizePaymentRepository,
  collectCodPaymentRepository,
  getAdminPaymentDetailRepository,
  getAdminPaymentsRepository,
  getPaymentByReferenceRepository,
  getPaymentForUserRepository,
  insertPaymentEventRepository,
  setPaymentScenarioRepository,
} from "./repository"
import { mockScenarioSchema, paymentReferenceSchema } from "./schema"
import {
  parsePaymentMetadata,
  safeCompare,
  signPaymentReference,
} from "./crypto"
import {
  defaultPaymentProvider,
  getPaymentProvider,
} from "./providers"
import { getStoreDisplayName } from "@/app/feature/settings/service"
import type {
  AdminPaymentDetail,
  AdminPaymentListResult,
  AdminPaymentQuery,
  MockPaymentView,
  PaymentActionState,
  PaymentCallbackResult,
  PaymentResultView,
  PaymentScenario,
  PaymentStatus,
} from "./types"

export const MOCK_MERCHANT_NAME = "فروشگاه آزمایشی Store"

export { signPaymentReference, parsePaymentMetadata }

function toStatus(value: string | null | undefined): PaymentStatus {
  return (value ?? "pending") as PaymentStatus
}

/* ==========================================================================
   CREATE SESSION
   ========================================================================== */

export type OnlinePaymentIntent = {
  reference: string
  redirectUrl: string
  expiresAt: Date
  metadata: string
}

/**
 * Creates a provider session before the order transaction. The returned
 * metadata contains the server-side verification signature (HMAC) which is
 * never sent to the browser.
 */
export async function createOnlinePaymentIntent(
  amount: number,
  description: string
): Promise<OnlinePaymentIntent> {
  const provider = defaultPaymentProvider

  const session = await provider.createSession({
    amount,
    description,
    callbackUrl: "/payment/callback",
  })

  const verificationHash = signPaymentReference(session.reference)

  return {
    reference: session.reference,
    redirectUrl: session.redirectUrl,
    expiresAt: session.expiresAt,
    metadata: JSON.stringify({
      description,
      sessionAmount: amount,
      verificationHash,
    }),
  }
}

/* ==========================================================================
   CUSTOMER VIEWS
   ========================================================================== */

function buildView(
  payment: NonNullable<
    Awaited<ReturnType<typeof getPaymentForUserRepository>>
  >,
  merchantName: string
): MockPaymentView {
  const metadata = parsePaymentMetadata(payment.metadata)
  const expiresAt = payment.expiresAt ?? null
  const isExpired = expiresAt ? expiresAt.getTime() < Date.now() : false

  return {
    reference: payment.authority ?? "",
    amount: payment.amount,
    orderId: payment.orderId,
    orderNumber: `#${payment.orderId}`,
    status: toStatus(payment.status),
    merchantName: merchantName || MOCK_MERCHANT_NAME,
    description:
      typeof metadata.description === "string"
        ? metadata.description
        : "پرداخت سفارش",
    expiresAt,
    isExpired,
  }
}

export async function getMockPaymentView(
  userId: number,
  reference: string
): Promise<MockPaymentView | null> {
  if (!paymentReferenceSchema.safeParse(reference).success) return null

  const [payment, merchantName] = await Promise.all([
    getPaymentForUserRepository(userId, reference),
    getStoreDisplayName(),
  ])

  if (!payment) return null

  return buildView(payment, merchantName)
}

export async function getPaymentResultView(
  userId: number,
  reference: string
): Promise<PaymentResultView | null> {
  const view = await getMockPaymentView(userId, reference)

  if (!view) return null

  /**
   * Lazily closes abandoned sessions. The finalize step is idempotent and
   * restores the order stock only once.
   */
  if (
    view.status === "pending" &&
    view.expiresAt &&
    view.expiresAt.getTime() < Date.now()
  ) {
    finalizePaymentRepository({
      reference,
      status: "expired",
      responseCode: "SESSION_EXPIRED",
      message: "نشست پرداخت منقضی شد و سفارش لغو شد.",
    })

    return getPaymentResultView(userId, reference)
  }

  const payment = await getPaymentForUserRepository(userId, reference)

  if (!payment) return null

  return {
    ...view,
    transactionId: payment.transactionId,
    responseCode: payment.responseCode,
    message:
      toStatus(payment.status) === "success"
        ? "پرداخت با موفقیت انجام شد."
        : toStatus(payment.status) === "refunded"
          ? "مبلغ پرداخت به حساب شما بازگردانده شد."
          : toStatus(payment.status) === "pending"
            ? "پرداخت هنوز نهایی نشده است."
            : "پرداخت انجام نشد.",
  }
}

/* ==========================================================================
   MOCK GATEWAY
   ========================================================================== */

export async function selectMockScenario(
  userId: number,
  input: unknown
): Promise<
  | { success: true; reference: string }
  | { success: false; message: string }
> {
  const parsed = mockScenarioSchema.safeParse(input)

  if (!parsed.success) {
    return { success: false, message: "سناریوی پرداخت معتبر نیست." }
  }

  const payment = await getPaymentForUserRepository(
    userId,
    parsed.data.reference
  )

  if (!payment) {
    return { success: false, message: "تراکنش پرداخت پیدا نشد." }
  }

  if (toStatus(payment.status) !== "pending") {
    return {
      success: false,
      message: "این تراکنش قبلاً پردازش شده است.",
    }
  }

  if (payment.expiresAt && payment.expiresAt.getTime() < Date.now()) {
    return {
      success: false,
      message: "نشست پرداخت منقضی شده است. سفارش لغو خواهد شد.",
    }
  }

  const paymentId = await setPaymentScenarioRepository(
    parsed.data.reference,
    parsed.data.scenario
  )

  if (paymentId) {
    await insertPaymentEventRepository({
      paymentId,
      type: "SCENARIO_SELECTED",
      message: `سناریوی آزمایشی: ${parsed.data.scenario}`,
      metadata: JSON.stringify({ scenario: parsed.data.scenario }),
    })
  }

  return { success: true, reference: parsed.data.reference }
}

export async function verifyPaymentCallback(
  reference: string
): Promise<PaymentCallbackResult> {
  if (!paymentReferenceSchema.safeParse(reference).success) {
    return {
      ok: false,
      status: "invalid",
      message: "شناسه تراکنش معتبر نیست.",
    }
  }

  const payment = await getPaymentByReferenceRepository(reference)

  if (!payment) {
    return {
      ok: false,
      status: "not_found",
      message: "تراکنش پرداخت پیدا نشد.",
    }
  }

  if (toStatus(payment.status) !== "pending") {
    return {
      ok: toStatus(payment.status) === "success",
      status: toStatus(payment.status),
      orderId: payment.orderId,
      duplicate: true,
      message: "این پرداخت قبلاً پردازش شده است.",
    }
  }

  const metadata = parsePaymentMetadata(payment.metadata)
  const verificationHash =
    typeof metadata.verificationHash === "string"
      ? metadata.verificationHash
      : ""

  if (
    !verificationHash ||
    !safeCompare(verificationHash, signPaymentReference(reference))
  ) {
    return {
      ok: false,
      status: "invalid",
      orderId: payment.orderId,
      message: "درخواست تأیید پرداخت معتبر نیست.",
    }
  }

  if (payment.amount !== payment.orderTotal || payment.amount <= 0) {
    return {
      ok: false,
      status: "invalid",
      orderId: payment.orderId,
      message: "مبلغ تراکنش با سفارش مطابقت ندارد.",
    }
  }

  const scenario = metadata.scenario as PaymentScenario | undefined

  if (
    !scenario ||
    ![
      "success",
      "insufficient_balance",
      "rejected",
      "canceled",
      "expired",
      "provider_error",
    ].includes(scenario)
  ) {
    return {
      ok: false,
      status: "invalid",
      orderId: payment.orderId,
      message: "درخواست تأیید پرداخت کامل نیست.",
    }
  }

  if (payment.expiresAt && payment.expiresAt.getTime() < Date.now()) {
    const expired = finalizePaymentRepository({
      reference,
      status: "expired",
      responseCode: "SESSION_EXPIRED",
      message: "نشست پرداخت منقضی شد و سفارش لغو شد.",
    })

    return {
      ok: false,
      status: expired.status === "not_found" ? "not_found" : "expired",
      orderId: payment.orderId,
      message: expired.message,
    }
  }

  const provider = getPaymentProvider(payment.gateway)

  if (!provider) {
    const result = finalizePaymentRepository({
      reference,
      status: "failed",
      responseCode: "PROVIDER_UNAVAILABLE",
      message: "درگاه پرداخت در دسترس نیست.",
    })

    return {
      ok: false,
      status: result.status === "not_found" ? "not_found" : "failed",
      orderId: payment.orderId,
      message: result.message,
    }
  }

  const verification = await provider
    .verify({
      reference,
      amount: payment.amount,
      scenario,
    })
    .catch(() => ({
      status: "failed" as const,
      transactionId: null,
      responseCode: "PROVIDER_ERROR",
      message: "ارتباط با درگاه پرداخت برقرار نشد. سفارش لغو شد.",
    }))

  const finalized = finalizePaymentRepository({
    reference,
    status: verification.status,
    transactionId: verification.transactionId,
    responseCode: verification.responseCode,
    message: verification.message,
  })

  return {
    ok: verification.status === "success",
    status:
      finalized.status === "not_found"
        ? "not_found"
        : (finalized.status as PaymentStatus),
    orderId: payment.orderId,
    message: verification.message,
  }
}

/* ==========================================================================
   ADMIN
   ========================================================================== */

export async function getAdminPayments(
  query: AdminPaymentQuery
): Promise<AdminPaymentListResult> {
  const { rows, total, page, pageSize, providers } =
    await getAdminPaymentsRepository(query)

  return {
    items: rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      amount: row.amount,
      gateway: row.gateway,
      status: toStatus(row.status),
      authority: row.authority,
      transactionId: row.transactionId,
      createdAt: row.createdAt,
      customerName: row.customerName,
      customerEmail: row.customerEmail,
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(Math.ceil(total / pageSize), 1),
    providers,
  }
}

export async function getAdminPaymentDetail(
  id: number
): Promise<AdminPaymentDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null

  const result = await getAdminPaymentDetailRepository(id)

  if (!result) return null

  const row = result.row
  const safeMetadata = parsePaymentMetadata(row.metadata)
  delete safeMetadata.verificationHash

  return {
    id: row.id,
    orderId: row.orderId,
    amount: row.amount,
    gateway: row.gateway,
    status: toStatus(row.status),
    authority: row.authority,
    transactionId: row.transactionId,
    createdAt: row.createdAt,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerId: row.customerId,
    orderStatus: row.orderStatus ?? "pending",
    orderTotal: row.orderTotal,
    responseCode: row.responseCode,
    metadata:
      Object.keys(safeMetadata).length > 0
        ? JSON.stringify(safeMetadata)
        : null,
    expiresAt: row.expiresAt,
    verifiedAt: row.verifiedAt,
    refundedAt: row.refundedAt,
    collectedAt: row.collectedAt,
    collectedByName: row.collectedByName ?? null,
    events: result.events,
  }
}

export async function refundPayment(
  paymentId: number,
  adminId: number
): Promise<PaymentActionState> {
  const payment = await getAdminPaymentDetail(paymentId)

  if (!payment) {
    return { success: false, message: "پرداخت پیدا نشد." }
  }

  if (payment.status !== "success") {
    return {
      success: false,
      message: "تنها پرداخت موفق قابل بازگشت است.",
    }
  }

  if (["shipped", "delivered"].includes(payment.orderStatus)) {
    return {
      success: false,
      message:
        "پرداخت سفارش‌های ارسال‌شده یا تحویل‌شده از این مسیر قابل بازگشت نیست.",
    }
  }

  const provider = getPaymentProvider(payment.gateway)

  if (!provider) {
    return {
      success: false,
      message: "درگاه این پرداخت از بازگشت وجه پشتیبانی نمی‌کند.",
    }
  }

  const refund = await provider
    .refund({
      reference: payment.authority ?? "",
      amount: payment.amount,
      transactionId: payment.transactionId,
    })
    .catch(() => ({
      success: false as const,
      responseCode: "REFUND_PROVIDER_ERROR",
      message: "ارتباط با درگاه برای بازگشت وجه برقرار نشد.",
    }))

  if (!refund.success) {
    return { success: false, message: refund.message }
  }

  const result = refundPaymentRepository(
    paymentId,
    adminId,
    refund.responseCode,
    refund.message
  )

  return { success: result.success, message: result.message }
}

/**
 * Used by checkout only to derive a stable, human readable description.
 */
export function buildPaymentDescription(orderNumber: string) {
  return `پرداخت سفارش ${orderNumber}`
}

/* ==========================================================================
   COD COLLECTION
   ========================================================================== */

/**
 * Money is only ever recorded through this explicit administrative action.
 * The amount is read from the stored payment, never trusted from the client,
 * and the repository enforces shipped/delivered status, idempotency and atomic
 * audit.
 */
export async function collectCodPayment(
  paymentId: number,
  adminId: number,
  note?: string
): Promise<PaymentActionState> {
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return { success: false, message: "شناسه پرداخت معتبر نیست." }
  }

  const cleanNote = note?.trim().slice(0, 500)

  const result = collectCodPaymentRepository(
    paymentId,
    adminId,
    cleanNote || undefined
  )

  return result
}
