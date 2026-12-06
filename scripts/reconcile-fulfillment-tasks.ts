import path from "node:path"

/**
 * Backfill fulfillment tasks for orders that already have an operational
 * fulfillment record but were created before task synchronisation existed.
 *
 * Usage:
 *   npx tsx scripts/reconcile-fulfillment-tasks.ts            # dry run
 *   npx tsx scripts/reconcile-fulfillment-tasks.ts --apply    # write changes
 */
const shouldApply = process.argv.includes("--apply")

async function main() {
  const { getFulfillmentTaskGaps, reconcileFulfillmentTasks } = await import(
    "@/app/feature/tasks/reconciliation"
  )

  const databasePath = process.env.DB_PATH ?? path.resolve("sqlite.db")

  if (!shouldApply) {
    const summary = getFulfillmentTaskGaps()
    console.log(
      JSON.stringify(
        { mode: "dry-run", databasePath, summary },
        null,
        2
      )
    )
    return
  }

  const result = reconcileFulfillmentTasks()
  console.log(JSON.stringify({ mode: "apply", databasePath, ...result }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
