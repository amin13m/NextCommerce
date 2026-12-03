import crypto from "node:crypto"

import type {
  CreatePaymentSessionInput,
  PaymentProvider,
  RefundPaymentInput,
  VerifyPaymentInput,
} from "./types"

const SESSION_TTL_MINUTES = 30

/**
 * Simulated payment provider. It deliberately performs no network calls and
 * never trusts client supplied amounts. The outcome is selected on the mock
 * gateway page and verified again on the callback route.
 */
export const mockPaymentProvider: PaymentProvider = {
  id: "mock",
  title: "درگاه پرداخت آزمایشی",

  async createSession(input: CreatePaymentSessionInput) {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new Error("PAYMENT_AMOUNT_INVALID")
    }

    const reference = `mock_${crypto.randomBytes(24).toString("hex")}`

    return {
      reference,
      redirectUrl: `/payment/mock/${encodeURIComponent(reference)}`,
      expiresAt: new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000),
    }
  },

  async verify(input: VerifyPaymentInput) {
    if (input.amount <= 0) {
      return {
        status: "failed" as const,
        transactionId: null,
        responseCode: "AMOUNT_INVALID",
        message: "مبلغ تراکنش معتبر نیست.",
      }
    }

    switch (input.scenario) {
      case "success":
        return {
          status: "success" as const,
          transactionId: `TXN-${crypto.randomBytes(10).toString("hex").toUpperCase()}`,
          responseCode: "00",
          message: "پرداخت با موفقیت تأیید شد.",
        }
      case "insufficient_balance":
        return {
          status: "failed" as const,
          transactionId: null,
          responseCode: "51",
          message: "موجودی حساب کافی نیست.",
        }
      case "rejected":
        return {
          status: "failed" as const,
          transactionId: null,
          responseCode: "05",
          message: "تراکنش توسط بانک رد شد.",
        }
      case "canceled":
        return {
          status: "canceled" as const,
          transactionId: null,
          responseCode: "17",
          message: "پرداخت توسط کاربر لغو شد.",
        }
      case "expired":
        return {
          status: "expired" as const,
          transactionId: null,
          responseCode: "SESSION_EXPIRED",
          message: "نشست پرداخت منقضی شده است.",
        }
      case "provider_error":
      default:
        return {
          status: "failed" as const,
          transactionId: null,
          responseCode: "96",
          message: "خطای موقت در درگاه پرداخت رخ داد.",
        }
    }
  },

  async refund(input: RefundPaymentInput) {
    if (!input.transactionId) {
      return {
        success: false,
        responseCode: "REFUND_NO_TXN",
        message: "شناسه تراکنش برای بازگشت وجه موجود نیست.",
      }
    }

    return {
      success: true,
      responseCode: "00",
      message: "بازگشت وجه شبیه‌سازی‌شده با موفقیت انجام شد.",
    }
  },
}
