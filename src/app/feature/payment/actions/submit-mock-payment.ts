"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { requireUser } from "@/app/feature/auth/auth"

import { selectMockScenario } from "../service"

export type MockPaymentState = {
  success: boolean
  message?: string
}

export async function submitMockPaymentAction(
  _prevState: MockPaymentState,
  formData: FormData
): Promise<MockPaymentState> {
  const reference = String(formData.get("reference") ?? "")
  const user = await requireUser(`/payment/mock/${reference}`)

  const result = await selectMockScenario(user.id, {
    reference,
    scenario: formData.get("scenario"),
  })

  if (!result.success) {
    return { success: false, message: result.message }
  }

  revalidatePath(`/payment/mock/${reference}`)

  redirect(`/payment/callback?ref=${encodeURIComponent(result.reference)}`)
}
