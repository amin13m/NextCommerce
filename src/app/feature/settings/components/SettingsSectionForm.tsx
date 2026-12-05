"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"

import {
  Button,
  FormField,
  FormMessage,
  Input,
  Select,
  Textarea,
} from "@/components/ui"

import { updateSettingsAction } from "../actions/update"
import type {
  SettingFieldDefinition,
  SettingValue,
  SettingsActionState,
} from "../types"

const initialState: SettingsActionState = { success: false }

function displayValue(value: SettingValue | undefined): string {
  if (value === undefined || value === null) return ""
  if (typeof value === "boolean") return value ? "فعال" : "غیرفعال"
  return String(value)
}

export default function SettingsSectionForm({
  sectionId,
  fields,
  values,
  canManage,
}: {
  sectionId: string
  fields: SettingFieldDefinition[]
  values: Record<string, SettingValue>
  canManage: boolean
}) {
  const router = useRouter()
  const [state, action, pending] = useActionState(
    updateSettingsAction,
    initialState
  )

  useEffect(() => {
    if (state.success) {
      router.refresh()
    }
  }, [state, router])

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="section" value={sectionId} />

      <div className="grid gap-5 md:grid-cols-2">
        {fields.map((field) => {
          const value = values[field.key] ?? field.defaultValue
          const name = field.field
          const readOnly = Boolean(field.readOnly) || !canManage
          const fullWidth =
            field.type === "textarea" || field.type === "boolean"

          if (field.type === "boolean") {
            return (
              <label
                key={field.key}
                className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-muted/20 p-4 text-sm transition hover:border-primary/30 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70"
              >
                <input
                  type="checkbox"
                  name={name}
                  defaultChecked={value === true}
                  disabled={readOnly}
                  className="mt-0.5 h-5 w-5 rounded border-border accent-primary"
                />

                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-semibold text-foreground">
                    {field.label}
                  </span>

                  {field.description && (
                    <span className="block text-xs leading-5 text-muted-foreground">
                      {field.description}
                    </span>
                  )}
                </span>
              </label>
            )
          }

          return (
            <FormField
              key={field.key}
              label={field.label}
              htmlFor={`setting-${sectionId}-${name}`}
              description={field.description}
              required={field.required}
              className={fullWidth ? "md:col-span-2" : undefined}
            >
              {field.type === "textarea" ? (
                <Textarea
                  id={`setting-${sectionId}-${name}`}
                  name={name}
                  defaultValue={displayValue(value)}
                  placeholder={field.placeholder}
                  disabled={readOnly}
                  rows={4}
                />
              ) : field.type === "select" ? (
                <Select
                  id={`setting-${sectionId}-${name}`}
                  name={name}
                  defaultValue={displayValue(value)}
                  disabled={readOnly}
                >
                  {(field.options ?? []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id={`setting-${sectionId}-${name}`}
                  name={name}
                  type={
                    field.type === "number"
                      ? "number"
                      : field.type === "email"
                        ? "email"
                        : field.type === "tel"
                          ? "tel"
                          : field.type === "url"
                            ? "text"
                            : "text"
                  }
                  inputMode={field.type === "number" ? "numeric" : undefined}
                  min={field.min}
                  max={field.max}
                  maxLength={field.maxLength}
                  defaultValue={displayValue(value)}
                  placeholder={field.placeholder}
                  disabled={readOnly}
                  dir={
                    field.type === "email" ||
                    field.type === "tel" ||
                    field.type === "url"
                      ? "ltr"
                      : undefined
                  }
                />
              )}

              {field.unit && (
                <p className="text-[11px] text-muted-foreground">
                  واحد: {field.unit}
                </p>
              )}
            </FormField>
          )
        })}
      </div>

      {state.message && (
        <FormMessage
          message={state.message}
          type={state.success ? "success" : "error"}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <p className="text-xs text-muted-foreground">
          هر تغییر همراه با مقدار قبلی و جدید در سوابق حسابرسی ثبت می‌شود.
        </p>

        <Button
          type="submit"
          loading={pending}
          disabled={pending || !canManage}
        >
          ذخیره تغییرات
        </Button>
      </div>
    </form>
  )
}
