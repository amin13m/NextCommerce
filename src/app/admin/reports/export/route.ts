import { requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import {
  buildCsvExport,
  formatDateInput,
  parseReportRange,
} from "@/app/feature/report/service"
import type { ReportExportType } from "@/app/feature/report/types"

export const dynamic = "force-dynamic"

const EXPORT_TYPES: ReportExportType[] = [
  "orders",
  "payments",
  "products",
  "customers",
  "coupons",
  "staff",
]

export async function GET(request: Request) {
  await requirePermission("reports.export")
  await assertModuleEnabled("reports")

  const { searchParams } = new URL(request.url)
  const typeParam = searchParams.get("type") ?? ""
  const type = EXPORT_TYPES.includes(typeParam as ReportExportType)
    ? (typeParam as ReportExportType)
    : null

  if (!type) {
    return new Response("نوع خروجی معتبر نیست.", { status: 400 })
  }

  const range = parseReportRange({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  })

  try {
    const csv = await buildCsvExport(type, range)
    const filename = `report-${type}-${formatDateInput(range.from)}-${formatDateInput(
      range.to
    )}.csv`

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return new Response("تولید خروجی ناموفق بود.", { status: 500 })
  }
}
