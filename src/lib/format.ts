export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value)
}

export function formatPrice(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value)
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return `${new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1,
  }).format(rounded)}٪`
}

export function formatJalali(date: Date | null | undefined): string {
  if (!date) {
    return "—"
  }

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

export function formatJalaliDateTime(date: Date | null | undefined): string {
  if (!date) {
    return "—"
  }

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function startOfDay(date: Date): Date {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}
