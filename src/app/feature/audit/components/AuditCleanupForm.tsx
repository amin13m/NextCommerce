"use client"

import { useActionState } from "react"

import {
  Button,
  FormField,
  FormMessage,
  Input,
  Textarea,
} from "@/components/ui"

import { cleanupAuditLogsAction } from "../actions/cleanup"
import type { AuditCleanupState } from "../types"

const initialState: AuditCleanupState = { success: false }

export default function AuditCleanupForm() {
  const [state, action, pending] = useActionState(
    cleanupAuditLogsAction,
    initialState
  )

  return (
    <form
      action={action}
      className="space-y-4"
      onSubmit={(event) => {
        if (
          !window.confirm(
            "رکوردهای حسابرسی قدیمی‌تر از تاریخ برش برای همیشه حذف می‌شوند. ادامه می‌دهید؟"
          )
        ) {
          event.preventDefault()
        }
      }}
    >
      <FormMessage
        message={state.message}
        type={state.success ? "success" : "error"}
      />

      <FormField
        label="حذف رکوردهای قدیمی‌تر از"
        htmlFor="audit-cutoff"
        required
        description="فقط رکوردهای پیش از این تاریخ و ساعت حذف می‌شوند."
      >
        <Input
          id="audit-cutoff"
          name="cutoff"
          type="datetime-local"
          required
        />
      </FormField>

      <FormField
        label="یادداشت"
        htmlFor="audit-note"
        description="اختیاری — همراه با شواهد پاک‌سازی ذخیره می‌شود."
      >
        <Textarea
          id="audit-note"
          name="note"
          rows={2}
          maxLength={500}
        />
      </FormField>

      <FormField
        label="تأیید نهایی"
        htmlFor="audit-confirm"
        required
        description="برای جلوگیری از حذف ناخواسته، عبارت DELETE را وارد کنید."
      >
        <Input
          id="audit-confirm"
          name="confirm"
          dir="ltr"
          placeholder="DELETE"
          autoComplete="off"
          required
        />
      </FormField>

      <Button
        type="submit"
        variant="outline"
        loading={pending}
        disabled={pending}
        className="text-destructive"
      >
        پاک‌سازی رکوردهای قدیمی
      </Button>
    </form>
  )
}
