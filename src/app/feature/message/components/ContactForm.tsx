"use client"

import { useActionState } from "react"

import { Button, Input, Textarea } from "@/components/ui"

import { submitContactMessageAction } from "../actions/public"
import type { MessageMutationResult } from "../types"

const initialState: MessageMutationResult = { success: false, message: "" }

export default function ContactForm({
  defaults,
}: {
  defaults?: { name?: string; email?: string; phone?: string }
}) {
  const [state, action, pending] = useActionState(
    submitContactMessageAction,
    initialState
  )

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="contact-name" className="text-sm font-semibold">
            نام و نام خانوادگی
          </label>
          <Input
            id="contact-name"
            name="name"
            required
            maxLength={120}
            defaultValue={defaults?.name ?? ""}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-email" className="text-sm font-semibold">
            ایمیل
          </label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            dir="ltr"
            required
            defaultValue={defaults?.email ?? ""}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-phone" className="text-sm font-semibold">
            تلفن (اختیاری)
          </label>
          <Input
            id="contact-phone"
            name="phone"
            dir="ltr"
            defaultValue={defaults?.phone ?? ""}
            placeholder="09xxxxxxxxx"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-subject" className="text-sm font-semibold">
            موضوع
          </label>
          <Input
            id="contact-subject"
            name="subject"
            required
            maxLength={200}
            placeholder="مثلاً پیگیری سفارش"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="contact-message" className="text-sm font-semibold">
          متن پیام
        </label>
        <Textarea
          id="contact-message"
          name="message"
          rows={6}
          required
          minLength={10}
          maxLength={4000}
          placeholder="پیام خود را بنویسید…"
        />
      </div>

      <Button type="submit" loading={pending}>
        ارسال پیام
      </Button>

      {state.message && (
        <p
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm ${
            state.success
              ? "border border-success/20 bg-success-soft text-success-strong"
              : "border border-danger/20 bg-danger-soft text-danger-strong"
          }`}
        >
          {state.message}
        </p>
      )}
    </form>
  )
}
