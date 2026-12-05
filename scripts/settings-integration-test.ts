import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-settings-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: condition, detail })
}

type SettingValue = string | number | boolean
type SettingsMap = Record<string, SettingValue>

async function main() {
  const { db } = await import("@/db")
  const { and, eq, inArray, isNull } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const authService = await import("@/app/feature/auth/service")
  const defaults = await import("@/app/feature/settings/defaults")
  const settings = await import("@/app/feature/settings/service")
  const inventoryService = await import("@/app/feature/inventory/service")
  const orderService = await import("@/app/feature/order/customer-service")

  const superUser = await authRepo.findUserById(1)
  const customer = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.role, "user"))
    .limit(1)
    .then((rows) => rows[0])

  check("super admin is available", Boolean(superUser?.isSuperAdmin))
  check("a customer account exists", Boolean(customer))

  if (!superUser) throw new Error("Super admin prerequisite missing")

  const customerUser = customer
    ? await authRepo.findUserById(customer.id)
    : null

  function getSection(sectionId: string) {
    if (!defaults.isSettingsSectionId(sectionId)) {
      throw new Error(`Unknown section: ${sectionId}`)
    }
    return defaults.getSettingsSection(sectionId)
  }

  function formFor(
    sectionId: string,
    current: SettingsMap,
    overrides: Record<string, SettingValue>
  ) {
    const section = getSection(sectionId)
    const form = new FormData()
    form.set("section", sectionId)

    for (const field of section.fields) {
      if (field.readOnly) continue

      const value = overrides[field.key] ?? current[field.key] ?? field.defaultValue

      if (field.type === "boolean") {
        if (value === true) form.set(field.field, "on")
      } else {
        form.set(field.field, String(value))
      }
    }

    return form
  }

  async function current(): Promise<SettingsMap> {
    return settings.getStoreSettings()
  }

  settings.invalidateSettingsCache()
  const initial = await current()

  check(
    "settings catalogue exposes general defaults",
    initial["general.storeName"] === "فروشگاه آنلاین"
  )
  check(
    "payment defaults are enabled for both methods",
    initial["payment.cod.enabled"] === true &&
      initial["payment.online.enabled"] === true
  )

  /* ================= PERSISTENCE & HISTORY ================= */

  const generalResult = await settings.updateSettingsSection(
    "general",
    formFor("general", initial, {
      "general.storeName": "فروشگاه تست یکپارچه",
      "general.storeOpen": true,
    }),
    superUser
  )
  check("general settings save", generalResult.success, generalResult.message)

  settings.invalidateSettingsCache()
  const afterGeneral = await current()
  check(
    "general settings persist in the database",
    afterGeneral["general.storeName"] === "فروشگاه تست یکپارچه"
  )

  const history = await settings.getSettingsHistory(50)
  const storeNameHistory = history.find(
    (item) => item.key === "general.storeName"
  )
  check(
    "change history records previous and new values",
    Boolean(storeNameHistory) &&
      storeNameHistory?.newValue === "فروشگاه تست یکپارچه" &&
      (storeNameHistory?.previousValue === null ||
        storeNameHistory?.previousValue === initial["general.storeName"])
  )

  const auditRows = await db
    .select({ id: schema.adminLogs.id })
    .from(schema.adminLogs)
    .where(eq(schema.adminLogs.action, "SETTINGS_UPDATED"))
  check("settings changes are audited", auditRows.length >= 1)

  /* ================= PAYMENT ENFORCEMENT ================= */

  let currentValues = await current()

  const disableCod = await settings.updateSettingsSection(
    "payment",
    formFor("payment", currentValues, {
      "payment.cod.enabled": false,
    }),
    superUser
  )
  check("payment method can be disabled", disableCod.success, disableCod.message)

  settings.invalidateSettingsCache()
  const checkoutContext = await settings.getCheckoutPaymentContext(100_000)
  check(
    "disabled payment method is hidden from checkout",
    !checkoutContext.methods.some((method) => method.method === "cod") &&
      checkoutContext.methods.some((method) => method.method === "online")
  )

  const directCod = await settings.assertPaymentMethodAvailable(
    "cod",
    100_000
  )
  check(
    "direct COD request is rejected server-side",
    !directCod.ok,
    directCod.ok ? undefined : directCod.message
  )

  currentValues = await current()
  const amountRange = await settings.updateSettingsSection(
    "payment",
    formFor("payment", currentValues, {
      "payment.cod.enabled": true,
      "payment.cod.minAmount": 50_000,
      "payment.cod.maxAmount": 200_000,
    }),
    superUser
  )
  check("payment amount range saves", amountRange.success, amountRange.message)

  settings.invalidateSettingsCache()
  const belowMinimum = await settings.assertPaymentMethodAvailable(
    "cod",
    10_000
  )
  const withinRange = await settings.assertPaymentMethodAvailable(
    "cod",
    100_000
  )
  const aboveMaximum = await settings.assertPaymentMethodAvailable(
    "cod",
    250_000
  )
  check(
    "minimum amount is enforced",
    !belowMinimum.ok,
    belowMinimum.ok ? undefined : belowMinimum.message
  )
  check("valid amount is accepted", withinRange.ok)
  check(
    "maximum amount is enforced",
    !aboveMaximum.ok,
    aboveMaximum.ok ? undefined : aboveMaximum.message
  )

  currentValues = await current()
  const disableAll = await settings.updateSettingsSection(
    "payment",
    formFor("payment", currentValues, {
      "payment.cod.enabled": false,
      "payment.online.enabled": false,
    }),
    superUser
  )
  check("both payment methods can be disabled", disableAll.success)

  settings.invalidateSettingsCache()
  const noMethods = await settings.getCheckoutPaymentContext(100_000)
  check("checkout exposes no method when all are disabled", noMethods.methods.length === 0)

  /* ================= HISTORICAL ORDERS ================= */

  const orderRows = await db
    .select({ id: schema.orders.id, userId: schema.orders.userId })
    .from(schema.orders)
    .limit(1)

  const orderCount = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)

  check("historical orders are still present", orderCount.length > 0)

  if (orderRows[0]) {
    const detail = await orderService.getCustomerOrderDetail(
      orderRows[0].userId,
      orderRows[0].id
    )
    check(
      "historical order still loads after payment settings change",
      detail !== null
    )
  }

  /* ================= INVENTORY SETTINGS ================= */

  currentValues = await current()
  const inventoryUpdate = await settings.updateSettingsSection(
    "inventory",
    formFor("inventory", currentValues, {
      "inventory.lowStockThreshold": 25,
      "inventory.requireAdjustmentReason": true,
    }),
    superUser
  )
  check(
    "inventory settings save",
    inventoryUpdate.success,
    inventoryUpdate.message
  )

  settings.invalidateSettingsCache()
  const inventorySummary = await inventoryService.getInventorySummary()
  const productRows = await db
    .select({ id: schema.products.id, stock: schema.products.stock })
    .from(schema.products)
    .where(isNull(schema.products.deletedAt))
  const expectedLowStock = productRows.filter(
    (product) =>
      Number(product.stock) > 0 && Number(product.stock) <= 25
  ).length

  check(
    "configurable low-stock threshold is applied",
    inventorySummary.lowStock === expectedLowStock,
    `${inventorySummary.lowStock} / ${expectedLowStock}`
  )

  if (productRows[0]) {
    const missingReason = await inventoryService.adjustStockService(
      {
        productId: productRows[0].id,
        mode: "increment",
        quantity: 1,
      },
      superUser.id
    )

    check(
      "adjustment reason can be required",
      !missingReason.success,
      missingReason.success ? undefined : missingReason.message
    )
  }

  /* ================= ORDER CANCELLATION SETTINGS ================= */

  currentValues = await current()
  const orderUpdate = await settings.updateSettingsSection(
    "order",
    formFor("order", currentValues, {
      "order.customerCancellationEnabled": false,
    }),
    superUser
  )
  check("order cancellation setting saves", orderUpdate.success)

  const cancellableOrder = await db
    .select({ id: schema.orders.id, userId: schema.orders.userId })
    .from(schema.orders)
    .where(
      inArray(schema.orders.status, [
        "pending",
        "paid",
        "processing",
      ])
    )
    .limit(1)
    .then((rows) => rows[0])

  if (cancellableOrder) {
    const blockedCancel = await orderService.cancelCustomerOrder(
      cancellableOrder.userId,
      cancellableOrder.id
    )
    check(
      "customer cancellation setting blocks cancellation",
      !blockedCancel.success,
      blockedCancel.success ? undefined : blockedCancel.message
    )
  }

  /* ================= SECURITY SETTINGS ================= */

  currentValues = await current()
  const securityUpdate = await settings.updateSettingsSection(
    "security",
    formFor("security", currentValues, {
      "security.minPasswordLength": 12,
      "security.allowRegistration": true,
      "security.sessionDays": 3,
    }),
    superUser
  )
  check("security settings save", securityUpdate.success)

  settings.invalidateSettingsCache()
  const security = await settings.getSecuritySettings()
  check(
    "security settings are applied",
    security.minPasswordLength === 12 && security.sessionDays === 3
  )

  const shortPassword = await authService.register({
    name: "Test Settings User",
    email: `settings-test-${Date.now()}@example.com`,
    password: "123456",
  })
  check(
    "configured password length is enforced on registration",
    !shortPassword.success,
    shortPassword.success ? undefined : shortPassword.massage
  )

  currentValues = await current()
  await settings.updateSettingsSection(
    "security",
    formFor("security", currentValues, {
      "security.allowRegistration": false,
    }),
    superUser
  )

  settings.invalidateSettingsCache()
  const closedRegistration = await authService.register({
    name: "Test Settings User Two",
    email: `settings-test-2-${Date.now()}@example.com`,
    password: "123456789012",
  })
  check(
    "registration can be disabled",
    !closedRegistration.success,
    closedRegistration.success ? undefined : closedRegistration.massage
  )

  /* ================= AUTHORIZATION ================= */

  if (customerUser) {
    const unauthorized = await settings.updateSettingsSection(
      "general",
      formFor("general", await current(), {
        "general.storeName": "Unauthorized change",
      }),
      customerUser
    )
    check(
      "customer without settings.manage cannot change settings",
      !unauthorized.success,
      unauthorized.success ? undefined : unauthorized.message
    )
  }

  /* ================= CHECKOUT FLOW REGRESSION ================= */

  const cartService = await import("@/app/feature/cart/service")

  if (customerUser) {
    const buyerId = customerUser.id

    await db
      .update(schema.users)
      .set({ phone: "09120000000" })
      .where(eq(schema.users.id, buyerId))
      .run()

    const address = await db
      .select({ id: schema.addresses.id })
      .from(schema.addresses)
      .where(
        and(
          eq(schema.addresses.userId, buyerId),
          isNull(schema.addresses.deletedAt)
        )
      )
      .limit(1)
      .then((rows) => rows[0])

    const product = await db
      .select({ id: schema.products.id, stock: schema.products.stock })
      .from(schema.products)
      .where(
        and(
          eq(schema.products.status, "active"),
          isNull(schema.products.deletedAt)
        )
      )
      .orderBy(schema.products.id)
      .limit(1)
      .then((rows) => rows[0])

    if (address && product) {
      const enableOnline = await settings.updateSettingsSection(
        "payment",
        formFor("payment", await current(), {
          "payment.online.enabled": true,
          "payment.online.minAmount": 0,
          "payment.online.maxAmount": 0,
          "payment.cod.enabled": false,
        }),
        superUser
      )
      check("online payment can be enabled for checkout", enableOnline.success)

      settings.invalidateSettingsCache()

      await cartService.clearCart(buyerId)

      const add = await cartService.addToCart(buyerId, {
        productId: product.id,
        variantId: null,
        quantity: 1,
      })
      check(
        "existing cart flow accepts an active product",
        add.success,
        add.success ? undefined : add.message
      )

      const stockBefore = Number(product.stock)
      const placed = await orderService.placeOrder(buyerId, {
        addressId: address.id,
        paymentMethod: "online",
      })
      check(
        "existing checkout flow places an online order",
        placed.success,
        placed.success ? undefined : placed.message
      )
      check(
        "placed order redirects to the mock payment page",
        placed.success &&
          String(placed.redirectTo ?? "").startsWith("/payment/mock/")
      )

      const stockAfter = await db
        .select({ stock: schema.products.stock })
        .from(schema.products)
        .where(eq(schema.products.id, product.id))
        .then((rows) => Number(rows[0]?.stock ?? stockBefore))
      check(
        "placing an order reserves inventory",
        stockAfter === stockBefore - 1,
        `${stockBefore} -> ${stockAfter}`
      )

      const addAgain = await cartService.addToCart(buyerId, {
        productId: product.id,
        variantId: null,
        quantity: 1,
      })
      check(
        "cart can be refilled after checkout",
        addAgain.success,
        addAgain.success ? undefined : addAgain.message
      )

      await settings.updateSettingsSection(
        "payment",
        formFor("payment", await current(), {
          "payment.online.enabled": false,
        }),
        superUser
      )
      settings.invalidateSettingsCache()

      const blockedCheckout = await orderService.placeOrder(buyerId, {
        addressId: address.id,
        paymentMethod: "online",
      })
      check(
        "direct checkout for a disabled method is rejected end-to-end",
        !blockedCheckout.success,
        blockedCheckout.success ? undefined : blockedCheckout.message
      )
    }
  }

  /* ================= REPORT ================= */

  let failed = 0
  for (const result of results) {
    const icon = result.passed ? "PASS" : "FAIL"
    if (!result.passed) failed += 1
    console.log(
      `${icon} — ${result.name}${result.detail ? ` (${result.detail})` : ""}`
    )
  }

  console.log(`\n${results.length - failed}/${results.length} checks passed`)

  const client = (db as unknown as { $client?: { close?: () => void } })
    .$client
  client?.close?.()
  fs.unlinkSync(testDb)

  if (failed > 0) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  try {
    fs.unlinkSync(testDb)
  } catch {}
  process.exit(1)
})
