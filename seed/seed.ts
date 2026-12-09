import { seedFoundation } from "./foundation"
import { seedCatalog } from "./one-week-seed"
import { seedActivity } from "./activity-seed"

async function step(name: string, fn: () => Promise<any>) {
  console.log(`\n===== ${name} =====`)
  const start = Date.now()
  try {
    const result = await fn()
    console.log(`${name} COMPLETED in ${Date.now() - start}ms`)
    if (result && typeof result === "object") console.log(JSON.stringify(result, null, 2))
    return result
  } catch (error) {
    console.error(`${name} FAILED:`, error)
    throw new Error(`Seed step failed: ${name}`)
  }
}

async function main() {
  await step("FOUNDATION", () => seedFoundation())
  await step("CATALOG", () => seedCatalog())
  await step("ACTIVITY", () => seedActivity({ force: true }))
  console.log("\nSEED ALL COMPLETED")
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })