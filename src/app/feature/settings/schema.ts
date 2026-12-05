import type {
  SettingFieldDefinition,
  SettingValue,
  SettingsSectionDefinition,
} from "./types"

export type ParsedSettingsForm =
  | {
      success: true
      values: Record<string, SettingValue>
    }
  | {
      success: false
      message: string
      fieldErrors: Record<string, string>
    }

type ValidatedField =
  | { success: true; value: SettingValue }
  | { success: false; message: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URL_PATTERN = /^(https?:\/\/|\/)/
const PHONE_PATTERN = /^[+0-9()\-\s]{3,30}$/

function validateField(
  field: SettingFieldDefinition,
  raw: FormDataEntryValue | null
): ValidatedField {
  if (field.type === "boolean") {
    return {
      success: true,
      value: raw === "on" || raw === "true" || raw === "1",
    }
  }

  const value = String(raw ?? "").trim()

  if (field.type === "number") {
    if (value.length === 0) {
      return {
        success: false,
        message: "مقدار عددی را وارد کنید.",
      }
    }

    const number = Number(value)

    if (!Number.isFinite(number) || !Number.isInteger(number)) {
      return {
        success: false,
        message: "مقدار باید یک عدد صحیح باشد.",
      }
    }

    if (field.min !== undefined && number < field.min) {
      return {
        success: false,
        message: `مقدار نباید کمتر از ${field.min} باشد.`,
      }
    }

    if (field.max !== undefined && number > field.max) {
      return {
        success: false,
        message: `مقدار نباید بیشتر از ${field.max} باشد.`,
      }
    }

    return { success: true, value: number }
  }

  if (field.type === "select") {
    const allowed = field.options?.map((option) => option.value) ?? []

    if (!allowed.includes(value)) {
      return {
        success: false,
        message: "گزینه انتخاب‌شده معتبر نیست.",
      }
    }

    return { success: true, value }
  }

  if (field.required && value.length === 0) {
    return {
      success: false,
      message: "این فیلد الزامی است.",
    }
  }

  if (value.length > (field.maxLength ?? 5000)) {
    return {
      success: false,
      message: `حداکثر طول مجاز ${field.maxLength ?? 5000} کاراکتر است.`,
    }
  }

  if (field.type === "email" && value.length > 0 && !EMAIL_PATTERN.test(value)) {
    return {
      success: false,
      message: "نشانی ایمیل معتبر نیست.",
    }
  }

  if (field.type === "url" && value.length > 0 && !URL_PATTERN.test(value)) {
    return {
      success: false,
      message: "نشانی باید با / یا http(s):// شروع شود.",
    }
  }

  if (
    field.type === "tel" &&
    value.length > 0 &&
    (!PHONE_PATTERN.test(value) ||
      value.replace(/\D/g, "").length < 3)
  ) {
    return {
      success: false,
      message: "شماره تلفن معتبر نیست.",
    }
  }

  return { success: true, value }
}

export function parseSettingsForm(
  section: SettingsSectionDefinition,
  formData: FormData
): ParsedSettingsForm {
  const values: Record<string, SettingValue> = {}
  const fieldErrors: Record<string, string> = {}

  for (const field of section.fields) {
    if (field.readOnly) continue

    const result = validateField(field, formData.get(field.field))

    if (!result.success) {
      fieldErrors[field.field] = result.message
      continue
    }

    values[field.key] = result.value
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstField = section.fields.find(
      (field) => fieldErrors[field.field]
    )

    return {
      success: false,
      message: firstField
        ? `${firstField.label}: ${fieldErrors[firstField.field]}`
        : "اطلاعات ارسال‌شده معتبر نیست.",
      fieldErrors,
    }
  }

  return { success: true, values }
}
