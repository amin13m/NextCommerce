import type { PaymentScenario, PaymentStatus } from "../types"

export type CreatePaymentSessionInput = {
  amount: number
  description: string
  callbackUrl: string
}

export type CreatePaymentSessionResult = {
  reference: string
  redirectUrl: string
  expiresAt: Date
}

export type VerifyPaymentInput = {
  reference: string
  amount: number
  scenario: PaymentScenario
}

export type VerifyPaymentResult = {
  status: Extract<PaymentStatus, "success" | "failed" | "canceled" | "expired">
  transactionId: string | null
  responseCode: string
  message: string
}

export type RefundPaymentInput = {
  reference: string
  amount: number
  transactionId: string | null
}

export type RefundPaymentResult = {
  success: boolean
  responseCode: string
  message: string
}

/**
 * Contract implemented by the test gateway and, later, by a real provider.
 * Checkout/order/payment services must only depend on this interface.
 */
export interface PaymentProvider {
  id: string
  title: string
  createSession(
    input: CreatePaymentSessionInput
  ): Promise<CreatePaymentSessionResult>
  verify(input: VerifyPaymentInput): Promise<VerifyPaymentResult>
  refund(input: RefundPaymentInput): Promise<RefundPaymentResult>
}
