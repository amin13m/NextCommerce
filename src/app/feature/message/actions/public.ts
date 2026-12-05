"use server"

import { getCurrentUser } from "@/app/feature/auth/auth"

import { createContactMessageService } from "../service"
import type { MessageMutationResult } from "../types"

export async function submitContactMessageAction(
  _prev: MessageMutationResult,
  formData: FormData
): Promise<MessageMutationResult> {
  const user = await getCurrentUser()

  return createContactMessageService({
    userId: user?.id ?? null,
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? "") || null,
    subject: String(formData.get("subject") ?? ""),
    message: String(formData.get("message") ?? ""),
  })
}
