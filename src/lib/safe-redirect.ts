/**
 * Only allow same-origin, absolute application paths.
 * Prevents open redirects through a `next` query parameter.
 */
export function safeInternalPath(
  value: FormDataEntryValue | string | null | undefined,
  fallback = "/"
): string {
  const path = typeof value === "string" ? value.trim() : ""

  if (!path.startsWith("/") || path.startsWith("//")) {
    return fallback
  }

  return path
}
