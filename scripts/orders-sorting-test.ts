import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-orders-sorting-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: Boolean(condition), detail })
}

const RANK: Record<string, number> = {
  pending: 0,
  paid: 1,
  processing: 2,
  shipped: 3,
  delivered: 4,
  canceled: 5,
}

async function main() {
  const { db } = await import("@/db")
  const { sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const { getAdminOrders } = await import("@/app/feature/order/service")

  const all = await getAdminOrders({ filter: "all", page: 1, pageSize: 50 })
  const pendingCount = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.orders)
    .where(sql`${schema.orders.status} = 'pending'`)
    .then((rows) => Number(rows[0]?.total ?? 0))

  check("admin order list returns rows", all.items.length > 0)
  check(
    "orders needing review are listed first",
    pendingCount > 0 ? all.items[0]?.status === "pending" : true,
    `first=${all.items[0]?.status} pending=${pendingCount}`
  )

  let rankValid = true
  let newestValid = true
  let previousRank = -1
  let previousCreated = Number.POSITIVE_INFINITY
  let previousId = Number.POSITIVE_INFINITY

  for (const item of all.items) {
    const rank = RANK[item.status] ?? 99
    if (rank < previousRank) rankValid = false

    const created = item.createdAt?.getTime() ?? 0

    if (rank === previousRank) {
      if (created > previousCreated) newestValid = false
      if (created === previousCreated && item.id > previousId) newestValid = false
    }

    previousRank = rank
    previousCreated = created
    previousId = item.id
  }

  check("status priority tiers never move backwards", rankValid)
  check("newest order is first inside each priority tier", newestValid)

  const delivered = await getAdminOrders({
    status: "delivered",
    page: 1,
    pageSize: 50,
  })
  const deliveredCount = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.orders)
    .where(sql`${schema.orders.status} = 'delivered'`)
    .then((rows) => Number(rows[0]?.total ?? 0))

  check(
    "status filter keeps the result count",
    delivered.total === deliveredCount,
    `list=${delivered.total} db=${deliveredCount}`
  )
  check(
    "status filter keeps all rows inside the requested status",
    delivered.items.every((item) => item.status === "delivered")
  )

  const page1 = await getAdminOrders({ filter: "all", page: 1, pageSize: 10 })
  const page2 = await getAdminOrders({ filter: "all", page: 2, pageSize: 10 })
  const page1Ids = new Set(page1.items.map((item) => item.id))

  check(
    "pagination has no overlap between pages",
    page2.items.every((item) => !page1Ids.has(item.id))
  )
  check(
    "pagination preserves the global priority order",
    page1.items.length === 0 ||
      (RANK[page1.items[0].status] ?? 99) <=
        (RANK[page2.items[0]?.status ?? page1.items[0].status] ?? 99)
  )

  const searchTerm = all.items[0]?.customerEmail?.split("@")[0]
  if (searchTerm) {
    const searched = await getAdminOrders({
      filter: "all",
      search: searchTerm,
      page: 1,
      pageSize: 50,
    })
    check(
      "search preserves a non-empty filtered result",
      searched.items.length > 0 &&
        searched.items.every((item) =>
          item.customerEmail.toLowerCase().includes(searchTerm.toLowerCase())
        )
    )
  }

  const passed = results.filter((result) => result.passed).length
  for (const result of results) {
    console.log(
      `${result.passed ? "PASS" : "FAIL"} — ${result.name}${
        result.detail ? ` (${result.detail})` : ""
      }`
    )
  }

  console.log(`\n${passed}/${results.length} checks passed`)
  if (passed !== results.length) process.exitCode = 1
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => {
    try {
      fs.unlinkSync(testDb)
    } catch {
      /* ignore cleanup failure */
    }
  })
