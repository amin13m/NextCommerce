"use client"

import { useActionState } from "react"

import { Button, FormField, FormMessage, Input } from "@/components/ui"

import { updateProfileAction } from "../actions/update-profile"
import type { ProfileActionState, ProfileData } from "../types"

const initialState: ProfileActionState = { success: false }

interface ProfileFormProps {
  profile: ProfileData
}

export default function ProfileForm({ profile }: ProfileFormProps) {
  const [state, action, pending] = useActionState(
    updateProfileAction,
    initialState
  )

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="نام و نام خانوادگی"
          htmlFor="profile-name"
          required
          error={state.fieldErrors?.name?.[0]}
        >
          <Input
            id="profile-name"
            name="name"
            defaultValue={profile.name}
            autoComplete="name"
            required
          />
        </FormField>

        <FormField
          label="ایمیل"
          htmlFor="profile-email"
          required
          error={state.fieldErrors?.email?.[0]}
        >
          <Input
            id="profile-email"
            name="email"
            type="email"
            defaultValue={profile.email}
            autoComplete="email"
            required
          />
        </FormField>

        <FormField
          label="شماره موبایل"
          htmlFor="profile-phone"
          description=""
          error={state.fieldErrors?.phone?.[0]}
        >
          <Input
            id="profile-phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone ?? ""}
            autoComplete="tel"
            placeholder="09123456789"
            dir="ltr"
          />
        </FormField>

        <FormField label="نقش حساب" htmlFor="profile-role">
          <Input
            id="profile-role"
            value={
              profile.role === "user"
                ? "کاربر"
                : profile.role === "admin"
                  ? "مدیر"
                  : "مدیر ارشد"
            }
            readOnly
            disabled
          />
        </FormField>
      </div>

      {state.message && (
        <FormMessage
          message={state.message}
          type={state.success ? "success" : "error"}
        />
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={pending}>
          {pending ? "در حال ذخیره..." : "ذخیره تغییرات"}
        </Button>
      </div>
    </form>
  )
}
