import crypto from "node:crypto"
import { cookies } from "next/headers"

export const GUEST_CART_COOKIE = "guest_cart"

const COOKIE_MAX_AGE = 30 * 24 * 60 * 60

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  }
}

/** Read-only access for server components (never creates a cookie). */
export async function readGuestCartToken(): Promise<string | null> {
  const store = await cookies()
  return store.get(GUEST_CART_COOKIE)?.value ?? null
}

/** Only call from Server Actions / Route Handlers. */
export async function getOrCreateGuestCartToken(): Promise<string> {
  const store = await cookies()
  const existing = store.get(GUEST_CART_COOKIE)?.value

  if (existing) return existing

  const token = crypto.randomBytes(24).toString("hex")
  store.set(GUEST_CART_COOKIE, token, cookieOptions())

  return token
}

export async function clearGuestCartCookie() {
  const store = await cookies()
  store.delete(GUEST_CART_COOKIE)
}
