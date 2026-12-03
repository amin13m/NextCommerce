"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2, Upload } from "lucide-react"

import { Button, FormMessage } from "@/components/ui"

import { removeAvatarAction } from "../actions/remove-avatar"
import { updateAvatarAction } from "../actions/update-avatar"
import type { ProfileData } from "../types"

const initialState = { success: false } as const

export default function AvatarManager({ profile }: { profile: ProfileData }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [pending, startTransition] = useTransition()
  const [uploadPending, setUploadPending] = useState(false)

  useEffect(() => {
    if (!success) return
    router.refresh()
  }, [success, router])

  const upload = async (formData: FormData) => {
    setUploadPending(true)
    setMessage(null)
    setSuccess(false)

    try {
      const result = await updateAvatarAction(initialState, formData)
      setSuccess(result.success)
      setMessage(result.message ?? null)
      if (result.success) formRef.current?.reset()
    } finally {
      setUploadPending(false)
    }
  }

  const remove = () => {
    if (!window.confirm("تصویر پروفایل حذف شود؟")) return

    startTransition(async () => {
      setSuccess(false)
      const result = await removeAvatarAction()
      setSuccess(result.success)
      setMessage(result.message ?? null)
    })
  }

  return (
    <div className="space-y-2 rounded-2xl border border-border bg-muted/20 p-3">
      <form ref={formRef} action={upload} className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="avatar"
          className="text-xs font-semibold text-muted-foreground"
        >
          تصویر پروفایل
        </label>

        <input
          id="avatar"
          name="avatar"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          className="max-w-[190px] text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-primary-soft file:px-2 file:py-1 file:text-xs file:font-semibold file:text-primary-strong"
        />

        <Button
          type="submit"
          size="sm"
          variant="outline"
          loading={uploadPending}
          disabled={uploadPending || pending}
        >
          <Upload className="h-4 w-4" />
          بارگذاری
        </Button>

        {profile.avatarMediaId && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive"
            loading={pending}
            disabled={pending || uploadPending}
            onClick={remove}
          >
            <Trash2 className="h-4 w-4" />
            حذف تصویر
          </Button>
        )}
      </form>

      <p className="text-[11px] text-muted-foreground">
        حداکثر ۵ مگابایت — JPG، PNG یا WebP
      </p>

      {message && <FormMessage message={message} type={success ? "success" : "error"} />}
    </div>
  )
}
