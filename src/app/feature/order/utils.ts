export function formatOrderDate(value: Date | null | undefined) {
  if (!value) return "-"

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

export function formatOrderNumber(id: number) {
  return `#${id.toLocaleString("fa-IR")}`
}
