"use server"

import { changePassword } from "../service"

export type PasswordChangeState = {
  success: boolean
  message?: string
}

export default async function UserchangePassword(
  _prevState: PasswordChangeState,
  formData: FormData
): Promise<PasswordChangeState> {
  const currentPassword = String(formData.get("currentPassword") ?? "")
  const newPassword = String(formData.get("newPassword") ?? "")
  const confirm = String(formData.get("confirmPassword") ?? "")

  const res = await changePassword(currentPassword, newPassword, confirm)

  if (!res.success) {
    if ("errors" in res && res.errors) {
      const first = Object.values(res.errors.fieldErrors ?? {})
        .flat()
        .find(Boolean)

      return { success: false, message: first ?? "اطلاعات واردشده معتبر نیست." }
    }

    return { success: false, message: res.massage ?? "تغییر رمز عبور انجام نشد." }
  }

  return { success: true, message: res.massage }
}
