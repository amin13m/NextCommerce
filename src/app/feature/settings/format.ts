import { formatNumber } from "@/lib/format"

import type { SettingValue } from "./types"

export function formatSettingValue(
  value: SettingValue | null | undefined,
  maxLength = 60
): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }

  if (typeof value === "boolean") {
    return value ? "فعال" : "غیرفعال"
  }

  if (typeof value === "number") {
    return formatNumber(value)
  }

  return value.length > maxLength
    ? `${value.slice(0, maxLength)}…`
    : value
}
