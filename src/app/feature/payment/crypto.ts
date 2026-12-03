import crypto from "node:crypto"

function getSecret() {
  return (
    process.env.PAYMENT_MOCK_SECRET ??
    "dev-only-mock-payment-secret-change-in-production"
  )
}

export function signPaymentReference(reference: string) {
  return crypto
    .createHmac("sha256", getSecret())
    .update(reference)
    .digest("hex")
}

export function safeCompare(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)

  if (left.length !== right.length) return false

  return crypto.timingSafeEqual(left, right)
}

export function parsePaymentMetadata(value: string | null | undefined) {
  if (!value) return {} as Record<string, unknown>

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

export { crypto }
