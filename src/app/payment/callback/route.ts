import { NextResponse } from "next/server"

import { paymentReferenceSchema } from "@/app/feature/payment/schema"
import { verifyPaymentCallback } from "@/app/feature/payment/service"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const reference = url.searchParams.get("ref") ?? ""

  if (!paymentReferenceSchema.safeParse(reference).success) {
    return NextResponse.redirect(
      new URL("/payment/result?error=invalid", request.url)
    )
  }

  await verifyPaymentCallback(reference)

  return NextResponse.redirect(
    new URL(`/payment/result?ref=${encodeURIComponent(reference)}`, request.url)
  )
}
