"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  replyToMessageService,
  updateMessageMetaService,
} from "../service"
import type { MessageMutationResult } from "../types"

function revalidateMessage(id?: number) {
  revalidatePath("/admin/messages")
  revalidatePath("/admin")

  if (id) revalidatePath(`/admin/messages/${id}`)
}

export async function updateMessageMetaAction(
  id: number,
  input: { status?: string; assignedTo?: number | null }
): Promise<MessageMutationResult> {
  const admin = await requirePermission("messages.manage")
  const result = await updateMessageMetaService(id, input, admin.id)

  if (result.success) revalidateMessage(id)

  return result
}

export async function replyToMessageAction(
  id: number,
  body: string
): Promise<MessageMutationResult> {
  const admin = await requirePermission("messages.manage")
  const result = await replyToMessageService(id, body, admin.id)

  if (result.success) revalidateMessage(id)

  return result
}
