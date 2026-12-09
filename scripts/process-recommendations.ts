import path from "node:path"

const args = process.argv.slice(2)

function getArg(name: string): string | undefined {
  const index = args.indexOf(name)
  if (index === -1) return undefined
  return args[index + 1]
}

function hasFlag(name: string): boolean {
  return args.includes(name)
}

const databasePath = process.env.DB_PATH ?? path.resolve("sqlite.db")
process.env.DB_PATH = databasePath

const batchSize = Number(getArg("--batch") ?? 25)
const productIdArg = getArg("--product")
const productId = productIdArg ? Number(productIdArg) : null

const runDirty = hasFlag("--dirty") || (!hasFlag("--stale") && !hasFlag("--missing") && !hasFlag("--all") && !hasFlag("--cleanup") && productId === null)
const runStale = hasFlag("--stale") || runDirty
const runMissing = hasFlag("--missing") || runDirty
const runAll = hasFlag("--all")
const runCleanup = hasFlag("--cleanup") || runDirty
const runSpecific = productId !== null

async function main() {
  const service = await import("@/app/feature/recommendation/service")
  const repository = await import("@/app/feature/recommendation/repository")

  const startedAt = Date.now()
  const summary = {
    databasePath,
    processed: 0,
    generated: 0,
    failed: 0,
    dirtyRemaining: 0,
    durationMs: 0,
    failures: [] as Array<{ productId: number; message: string }>,
    cleanupRemoved: 0,
  }

  if (runSpecific && productId !== null) {
    const result = await service.processSpecificProduct(productId)
    summary.processed += result.processed
    summary.generated += result.generated
    summary.failed += result.failed
    summary.failures.push(...result.failures)
  }

  if (runAll) {
    const result = await service.processAllProducts(batchSize)
    summary.processed += result.processed
    summary.generated += result.generated
    summary.failed += result.failed
    summary.failures.push(...result.failures)
  }

  if (runDirty) {
    const result = await service.processDirtyProducts(batchSize)
    summary.processed += result.processed
    summary.generated += result.generated
    summary.failed += result.failed
    summary.failures.push(...result.failures)
  }

  if (runStale) {
    const result = await service.processStaleProducts(batchSize)
    summary.processed += result.processed
    summary.generated += result.generated
    summary.failed += result.failed
    summary.failures.push(...result.failures)
  }

  if (runMissing) {
    const result = await service.processMissingProducts(batchSize)
    summary.processed += result.processed
    summary.generated += result.generated
    summary.failed += result.failed
    summary.failures.push(...result.failures)
  }

  if (runCleanup) {
    summary.cleanupRemoved = await service.runCleanup()
  }

  summary.dirtyRemaining = await repository.getDirtyCount()
  summary.durationMs = Date.now() - startedAt

  console.log(JSON.stringify(summary, null, 2))

  const client = (await import("@/db")).db as unknown as {
    $client?: { close?: () => void }
  }
  client?.$client?.close?.()

  if (summary.failed > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})