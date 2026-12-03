import { mockPaymentProvider } from "./mock"
import type { PaymentProvider } from "./types"

const providers: Record<string, PaymentProvider> = {
  [mockPaymentProvider.id]: mockPaymentProvider,
}

/**
 * Single place to register a real gateway adapter later. Business services
 * resolve the provider by its persisted `payments.gateway` value and never
 * import a concrete provider directly.
 */
export function getPaymentProvider(id: string): PaymentProvider | null {
  return providers[id] ?? null
}

export const defaultPaymentProvider = mockPaymentProvider

export type { PaymentProvider } from "./types"
