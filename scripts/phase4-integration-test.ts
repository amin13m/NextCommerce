import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-phase4-test.db")

if (fs.existsSync(testDb)) fs.unlinkSync(testDb)
fs.copyFileSync(sourceDb, testDb)
process.env.DB_PATH = testDb

type Result = { name: string; passed: boolean; detail?: string }
const results: Result[] = []

function check(name: string, condition: boolean, detail?: string) {
  results.push({ name, passed: Boolean(condition), detail })
}

async function main() {
  const { db } = await import("@/db")
  const { and, eq, isNull, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const defaults = await import("@/app/feature/rbac/defaults")
  const customerRepo = await import("@/app/feature/order/customer-repository")
  const orderRepo = await import("@/app/feature/order/repository")
  const fulfillment = await import("@/app/feature/fulfillment/service")
  const operations = await import("@/app/feature/inventory/operations-service")
  const variants = await import("@/app/feature/product/variants-service")
  const ledger = await import("@/app/feature/inventory/stock-ledger")

  const stamp = Date.now()

  const superUser = await authRepo.findUserById(1)
  check("super admin prerequisite exists", Boolean(superUser?.isSuperAdmin))
  if (!superUser) throw new Error("super admin missing")
  const adminId = superUser.id

  const customer = await db
    .select({ id: schema.users.id, name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.role, "user"))
    .limit(1)
    .then((rows) => rows[0])

  check("customer prerequisite exists", Boolean(customer))
  if (!customer) throw new Error("customer missing")

  const address =
    (await db
      .select({
        id: schema.addresses.id,
        city: schema.addresses.city,
        street: schema.addresses.street,
        postalCode: schema.addresses.postalCode,
      })
      .from(schema.addresses)
      .where(eq(schema.addresses.userId, customer.id))
      .limit(1)
      .then((rows) => rows[0])) ??
    (await db
      .insert(schema.addresses)
      .values({
        userId: customer.id,
        city: "تهران",
        street: "خیابان تست فاز چهار",
        postalCode: "1234567890",
        isDefault: true,
      })
      .returning({
        id: schema.addresses.id,
        city: schema.addresses.city,
        street: schema.addresses.street,
        postalCode: schema.addresses.postalCode,
      })
      .get())

  /* ================= SCHEMA / PERMISSIONS ================= */

  const phase4Tables = (await db.all(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('warehouses','warehouse_stock','inventory_movements','inventory_receipts','inventory_counts','fulfillment_history','fulfillments')`
  )) as unknown as Array<{ name: string }>

  check(
    "phase 4 tables exist",
    [
      "warehouses",
      "warehouse_stock",
      "inventory_movements",
      "inventory_receipts",
      "inventory_counts",
      "fulfillments",
      "fulfillment_history",
    ].every((name) => phase4Tables.some((row) => row.name === name)),
    phase4Tables.map((row) => row.name).join(", ")
  )

  const permissionRows = await db
    .select({ key: schema.permissions.key })
    .from(schema.permissions)
    .where(sql`${schema.permissions.key} LIKE 'fulfillment.%' OR ${schema.permissions.key} LIKE 'courier.%' OR ${schema.permissions.key} LIKE 'warehouses.%' OR ${schema.permissions.key} IN ('inventory.count','inventory.discrepancy')`)

  check(
    "phase 4 permissions are seeded",
    [
      "fulfillment.view",
      "fulfillment.manage",
      "fulfillment.assign",
      "courier.view",
      "courier.update",
      "warehouses.view",
      "warehouses.manage",
      "inventory.count",
      "inventory.discrepancy",
    ].every((key) => permissionRows.some((row) => row.key === key))
  )

  const roleByKey = new Map(defaults.DEFAULT_ROLES.map((role) => [role.key, role]))
  const allows = (roleKey: string, permission: string) =>
    Boolean(roleByKey.get(roleKey)?.permissions.includes(permission))

  check(
    "warehouse staff can operate stock but cannot refund",
    allows("warehouse_staff", "inventory.adjust") &&
      allows("warehouse_staff", "inventory.receive") &&
      !allows("warehouse_staff", "payments.refund")
  )
  check(
    "courier can update delivery but cannot change products or prices",
    allows("courier", "courier.update") &&
      !allows("courier", "products.update") &&
      !allows("courier", "payments.refund") &&
      !allows("courier", "inventory.adjust")
  )
  check(
    "fulfillment staff cannot edit payment configuration or refund",
    allows("fulfillment_staff", "fulfillment.manage") &&
      !allows("fulfillment_staff", "payments.refund") &&
      !allows("fulfillment_staff", "payments.collect") &&
      !allows("fulfillment_staff", "settings.update")
  )
  check(
    "finance manager can refund but cannot adjust stock arbitrarily",
    allows("finance_manager", "payments.refund") &&
      !allows("finance_manager", "inventory.adjust") &&
      !allows("finance_manager", "inventory.receive")
  )
  check(
    "super admin retains full access",
    (roleByKey.get(defaults.SUPER_ADMIN_ROLE_KEY)?.isSuperAdmin ?? false) === true
  )

  /* ================= WAREHOUSES ================= */

  const defaultWarehouse = await db
    .select({ id: schema.warehouses.id })
    .from(schema.warehouses)
    .where(
      and(
        eq(schema.warehouses.isDefault, true),
        eq(schema.warehouses.isActive, true)
      )
    )
    .limit(1)
    .then((rows) => rows[0])

  check("active default warehouse exists", Boolean(defaultWarehouse))
  if (!defaultWarehouse) throw new Error("default warehouse missing")

  const secondary = await operations.saveWarehouse(
    {
      name: `انبار تست ${stamp}`,
      code: `TST-${stamp}`,
      city: "کرج",
      isActive: true,
      isDefault: false,
    },
    adminId
  )
  check("secondary warehouse can be created", secondary.success, secondary.message)
  if (!secondary.id) throw new Error("secondary warehouse missing")

  const inactive = await operations.saveWarehouse(
    {
      name: `انبار غیرفعال ${stamp}`,
      code: `OFF-${stamp}`,
      isActive: false,
      isDefault: false,
    },
    adminId
  )
  check("inactive warehouse can be created", inactive.success, inactive.message)

  const duplicateWarehouse = await operations.saveWarehouse(
    {
      name: "کد تکراری",
      code: `tst-${stamp}`,
      isActive: true,
      isDefault: false,
    },
    adminId
  )
  check(
    "warehouse code must be unique (case-insensitive)",
    duplicateWarehouse.success === false,
    duplicateWarehouse.message
  )

  const warehouseList = await operations.getWarehouses()
  check(
    "exactly one default warehouse remains",
    warehouseList.filter((warehouse) => warehouse.isDefault).length === 1
  )

  /* ================= FRESH TEST CATALOG ================= */

  async function createProduct(label: string, stock: number) {
    return db
      .insert(schema.products)
      .values({
        name: `محصول ${label} ${stamp}`,
        slug: `phase4-${label}-${stamp}`,
        sku: `P4-${label.toUpperCase()}-${stamp}`,
        price: 100_000,
        stock,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning({
        id: schema.products.id,
        name: schema.products.name,
        sku: schema.products.sku,
      })
      .get()
  }

  const productA = await createProduct("a", 10)
  const productB = await createProduct("b", 10)
  const productC = await createProduct("c", 1)

  db.transaction((tx) => {
    ledger.ensureWarehouseStockTx(tx, {
      warehouseId: defaultWarehouse.id,
      productId: productA.id,
      initialStock: 10,
    })
    ledger.ensureWarehouseStockTx(tx, {
      warehouseId: defaultWarehouse.id,
      productId: productB.id,
      initialStock: 10,
    })
    ledger.ensureWarehouseStockTx(tx, {
      warehouseId: defaultWarehouse.id,
      productId: productC.id,
      initialStock: 1,
    })
  })

  const stockOf = (productId: number, variantId: number | null = null) =>
    db.transaction((tx) =>
      ledger.currentAggregateStockTx(tx, productId, variantId)
    )

  const warehouseStockOf = (
    warehouseId: number,
    productId: number,
    variantId: number | null = null
  ) =>
    db
      .select({ stock: schema.warehouseStock.stock })
      .from(schema.warehouseStock)
      .where(
        and(
          eq(schema.warehouseStock.warehouseId, warehouseId),
          eq(schema.warehouseStock.productId, productId),
          variantId === null
            ? isNull(schema.warehouseStock.variantId)
            : eq(schema.warehouseStock.variantId, variantId)
        )
      )
      .limit(1)
      .then((rows) => (rows[0] ? Number(rows[0].stock) : null))

  const allWarehouseStockSum = async (productId: number) =>
    db
      .select({ total: sql<number>`COALESCE(SUM(${schema.warehouseStock.stock}), 0)` })
      .from(schema.warehouseStock)
      .where(eq(schema.warehouseStock.productId, productId))
      .then((rows) => Number(rows[0]?.total ?? 0))

  /* ================= RECEIVING ================= */

  const receipt = await operations.createReceipt(
    {
      warehouseId: secondary.id,
      productId: productA.id,
      quantity: 3,
      reference: `RCV-${stamp}`,
      note: "ورود تست",
    },
    adminId
  )
  check("receipt is created", receipt.success, receipt.message)
  if (!receipt.id) throw new Error("receipt missing")

  check(
    "pending receipt does not change stock",
    (await stockOf(productA.id)) === 10
  )

  const confirmedReceipt = await operations.confirmReceipt(
    receipt.id,
    adminId
  )
  check("receipt confirmation succeeds", confirmedReceipt.success, confirmedReceipt.message)
  check(
    "receipt increases aggregate and target warehouse stock",
    (await stockOf(productA.id)) === 13 &&
      (await warehouseStockOf(secondary.id, productA.id)) === 3
  )

  const duplicateReceipt = await operations.confirmReceipt(
    receipt.id,
    adminId
  )
  check(
    "duplicate receipt confirmation is rejected and does not double stock",
    duplicateReceipt.success === false && (await stockOf(productA.id)) === 13,
    duplicateReceipt.message
  )

  /* ================= COUNTING / DISCREPANCY ================= */

  const missingReason = await operations.createCount(
    {
      warehouseId: secondary.id,
      confirm: true,
      items: [
        {
          productId: productA.id,
          countedStock: 1,
        },
      ],
    },
    adminId
  )
  check(
    "count discrepancy requires a reason",
    missingReason.success === false,
    missingReason.message
  )

  const count = await operations.createCount(
    {
      warehouseId: secondary.id,
      note: "شمارش دوره‌ای تست",
      confirm: true,
      items: [
        {
          productId: productA.id,
          countedStock: 1,
          discrepancyReason: "شکستگی در انبار",
        },
      ],
    },
    adminId
  )
  check("count is created and confirmed", count.success, count.message)
  check(
    "count reconciles aggregate and warehouse stock",
    (await stockOf(productA.id)) === 11 &&
      (await warehouseStockOf(secondary.id, productA.id)) === 1
  )

  const discrepancies = await operations.getDiscrepancies()
  check(
    "confirmed discrepancy is reported with its reason and warehouse",
    discrepancies.some(
      (row) =>
        row.productId === productA.id &&
        row.warehouseName === `انبار تست ${stamp}` &&
        row.discrepancyReason === "شکستگی در انبار"
    )
  )

  /* ================= MANUAL ADJUSTMENT ================= */

  const adjustment = await operations.adjustWarehouseStock(
    {
      warehouseId: defaultWarehouse.id,
      productId: productA.id,
      mode: "increment",
      quantity: 2,
      reason: "اصلاح تست",
    },
    adminId
  )
  check("manual adjustment is recorded", adjustment.success, adjustment.message)
  check(
    "manual adjustment changes aggregate and warehouse together",
    (await stockOf(productA.id)) === 13 &&
      (await warehouseStockOf(defaultWarehouse.id, productA.id)) === 12
  )

  const negativeAdjustment = await operations.adjustWarehouseStock(
    {
      warehouseId: defaultWarehouse.id,
      productId: productA.id,
      mode: "decrement",
      quantity: 99,
      reason: "کاهش غیرمجاز",
    },
    adminId
  )
  check(
    "adjustment cannot take stock below zero",
    negativeAdjustment.success === false && (await stockOf(productA.id)) === 13,
    negativeAdjustment.message
  )

  const adjustmentHistory = await operations.getMovements(productA.id)
  check(
    "inventory history attributes receipt, count and adjustment to the employee",
    ["receiving", "count", "adjustment"].every((type) =>
      adjustmentHistory.some(
        (row) => row.sourceType === type && row.actorName === superUser.name
      )
    )
  )

  /* ================= LOW STOCK ALERT ================= */

  const lowStockAdjustment = await operations.adjustWarehouseStock(
    {
      warehouseId: defaultWarehouse.id,
      productId: productC.id,
      mode: "decrement",
      quantity: 1,
      reason: "تخلیه تست",
    },
    adminId
  )
  check("low-stock fixture adjustment succeeds", lowStockAdjustment.success)

  const lowStockTasks = await db
    .select({ id: schema.tasks.id })
    .from(schema.tasks)
    .where(eq(schema.tasks.dedupeKey, `inventory:low:${productC.id}`))
  check(
    "low-stock alert task is generated and deduplicated",
    lowStockTasks.length === 1
  )

  /* ================= VARIANTS ================= */

  const variant = await variants.createVariant(
    {
      productId: productA.id,
      sku: `VAR-${stamp}`,
      color: "قرمز",
      size: "L",
      price: 120_000,
      stock: 5,
      imageUrl: "/test/variant.png",
    },
    adminId
  )
  check("variant can be created", variant.success, variant.message)
  if (!variant.variantId) throw new Error("variant missing")

  check(
    "variant opening stock is written to the ledger and default warehouse",
    (await stockOf(productA.id, variant.variantId)) === 5 &&
      (await warehouseStockOf(
        defaultWarehouse.id,
        productA.id,
        variant.variantId
      )) === 5
  )

  const duplicateVariant = await variants.createVariant(
    {
      productId: productA.id,
      sku: `VAR-${stamp}`,
      stock: 1,
    },
    adminId
  )
  check("variant SKU must be unique", duplicateVariant.success === false)

  const updatedVariant = await variants.updateVariant(
    {
      productId: productA.id,
      variantId: variant.variantId,
      sku: `VAR-${stamp}`,
      color: "آبی",
      size: "XL",
      price: 130_000,
      imageUrl: "/test/variant-2.png",
    },
    adminId
  )
  check("variant SKU, price, color, size and image can be edited", updatedVariant.success)

  const deactivated = await variants.setVariantActive(
    {
      productId: productA.id,
      variantId: variant.variantId,
      isActive: false,
    },
    adminId
  )
  check("variant can be deactivated", deactivated.success)

  const inactiveCheckout = customerRepo.createOrderFromCartRepository(
    customer.id,
    address,
    [{ productId: productA.id, variantId: variant.variantId, quantity: 1, unitPrice: 0 }],
    { method: "cod" }
  )
  check(
    "inactive variant cannot be purchased",
    inactiveCheckout.success === false
  )

  await variants.setVariantActive(
    {
      productId: productA.id,
      variantId: variant.variantId,
      isActive: true,
    },
    adminId
  )

  /* ================= ORDER / FULFILLMENT HELPERS ================= */

  async function createProcessingOrder(
    productId: number,
    variantId: number | null,
    quantity: number
  ) {
    const created = customerRepo.createOrderFromCartRepository(
      customer.id,
      address,
      [{ productId, variantId, quantity, unitPrice: 0 }],
      { method: "cod" }
    )

    if (!created.success) return created

    db.update(schema.orders)
      .set({ status: "processing" })
      .where(eq(schema.orders.id, created.orderId))
      .run()

    const record = await fulfillment.ensureFulfillment(
      created.orderId,
      adminId
    )

    if (!record) {
      return { success: false as const, message: "fulfillment missing" }
    }

    return {
      success: true as const,
      orderId: created.orderId,
      fulfillmentId: record.id,
      total: created.total,
    }
  }

  const advance = (fulfillmentId: number, status: string, extra = {}) =>
    fulfillment.advanceFulfillmentService(
      { fulfillmentId, status, ...extra },
      adminId
    )

  const courierAdvance = (fulfillmentId: number, status: string, extra = {}) =>
    fulfillment.courierTransitionService(
      { fulfillmentId, status, ...extra },
      adminId
    )

  const orderAggregateCount = async (orderId: number) =>
    db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.inventoryMovements)
      .where(
        and(
          eq(schema.inventoryMovements.sourceType, "order"),
          eq(schema.inventoryMovements.sourceId, orderId)
        )
      )
      .then((rows) => Number(rows[0]?.total ?? 0))

  /* ================= SUCCESSFUL DELIVERY WORKFLOW ================= */

  const order1 = await createProcessingOrder(productB.id, null, 2)
  check("order is created and reserved", order1.success)
  if (!order1.success) throw new Error(order1.message)

  check(
    "checkout deducts stock exactly once",
    (await stockOf(productB.id)) === 8 && (await orderAggregateCount(order1.orderId)) === 1
  )

  const order1Fulfillment = await fulfillment.getFulfillmentDetail(
    order1.fulfillmentId
  )
  check(
    "fulfillment starts in pending review",
    order1Fulfillment?.status === "pending_review",
    order1Fulfillment?.status
  )

  let transition = await advance(order1.fulfillmentId, "picking")
  check(
    "pending review cannot skip assignment",
    transition.success === false,
    transition.message
  )

  const assignment = await fulfillment.assignFulfillmentService(
    {
      fulfillmentId: order1.fulfillmentId,
      warehouseId: secondary.id,
      assignedUserId: adminId,
      note: "تخصیص به انبار دوم",
    },
    adminId
  )
  check("fulfillment assignment succeeds", assignment.success, assignment.message)
  check(
    "assignment relocates reserved units without changing aggregate stock",
    (await stockOf(productB.id)) === 8 &&
      (await warehouseStockOf(defaultWarehouse.id, productB.id)) === 6 &&
      (await warehouseStockOf(secondary.id, productB.id)) === 2
  )

  const inactiveAssignment = await fulfillment.assignFulfillmentService(
    {
      fulfillmentId: order1.fulfillmentId,
      warehouseId: inactive.id,
      assignedUserId: adminId,
    },
    adminId
  )
  check(
    "fulfillment cannot be assigned to an inactive warehouse",
    inactiveAssignment.success === false,
    inactiveAssignment.message
  )

  transition = await advance(order1.fulfillmentId, "picking")
  check("assigned fulfillment can start picking", transition.success, transition.message)
  transition = await advance(order1.fulfillmentId, "picked")
  check("picking can be confirmed", transition.success, transition.message)
  transition = await advance(order1.fulfillmentId, "packing")
  check("picked fulfillment can start packing", transition.success, transition.message)
  transition = await advance(order1.fulfillmentId, "packed")
  check("packing can be completed", transition.success, transition.message)
  transition = await advance(order1.fulfillmentId, "ready_for_dispatch")
  check("packed fulfillment becomes ready for dispatch", transition.success, transition.message)

  const duplicatePacking = await advance(order1.fulfillmentId, "packed")
  check(
    "duplicate transition request is rejected",
    duplicatePacking.success === false,
    duplicatePacking.message
  )

  const courierAssignment = await fulfillment.assignFulfillmentService(
    {
      fulfillmentId: order1.fulfillmentId,
      courierId: adminId,
      trackingCode: `TRK-${stamp}`,
      note: "تخصیص پیک",
    },
    adminId
  )
  check("courier assignment succeeds", courierAssignment.success, courierAssignment.message)

  const courierShipment = await fulfillment.getCourierShipmentDetail(
    order1.fulfillmentId,
    adminId
  )
  check(
    "assigned courier can see the shipment with minimal data",
    Boolean(courierShipment) &&
      courierShipment?.customerName === customer.name &&
      !("total" in (courierShipment ?? {}))
  )

  const otherCourierView = await fulfillment.getCourierShipmentDetail(
    order1.fulfillmentId,
    999_999
  )
  check("unassigned courier cannot see the shipment", otherCourierView === null)

  const unauthorizedCourierTransition =
    await fulfillment.courierTransitionService(
      { fulfillmentId: order1.fulfillmentId, status: "picked_up" },
      999_999
    )
  check(
    "unassigned courier cannot change shipment status",
    unauthorizedCourierTransition.success === false,
    unauthorizedCourierTransition.message
  )

  transition = await courierAdvance(order1.fulfillmentId, "picked_up")
  check("courier confirms pickup", transition.success, transition.message)
  transition = await courierAdvance(order1.fulfillmentId, "out_for_delivery")
  check("shipment can go out for delivery", transition.success, transition.message)

  const orderAfterShip = await db
    .select({ status: schema.orders.status })
    .from(schema.orders)
    .where(eq(schema.orders.id, order1.orderId))
    .then((rows) => rows[0]?.status)
  check("order becomes shipped when the courier starts delivery", orderAfterShip === "shipped")

  transition = await courierAdvance(order1.fulfillmentId, "delivered", {
    proofOfDelivery: `POD-${stamp}`,
    note: "تحویل به مشتری",
  })
  check("delivery can be confirmed with proof", transition.success, transition.message)

  const deliveredDetail = await fulfillment.getFulfillmentDetail(
    order1.fulfillmentId
  )
  const orderAfterDelivery = await db
    .select({ status: schema.orders.status })
    .from(schema.orders)
    .where(eq(schema.orders.id, order1.orderId))
    .then((rows) => rows[0]?.status)

  check(
    "delivery updates order and stores proof of delivery",
    orderAfterDelivery === "delivered" &&
      deliveredDetail?.proofOfDelivery === `POD-${stamp}`
  )
  check(
    "delivery does not deduct stock twice",
    (await stockOf(productB.id)) === 8 &&
      (await orderAggregateCount(order1.orderId)) === 1
  )

  const duplicateDelivery = await courierAdvance(
    order1.fulfillmentId,
    "delivered"
  )
  check("duplicate delivery request is rejected", duplicateDelivery.success === false)

  /* ================= FAILED DELIVERY ================= */

  const order2 = await createProcessingOrder(productB.id, null, 1)
  if (!order2.success) throw new Error(order2.message)

  await fulfillment.assignFulfillmentService(
    { fulfillmentId: order2.fulfillmentId, warehouseId: secondary.id },
    adminId
  )
  await fulfillment.assignFulfillmentService(
    { fulfillmentId: order2.fulfillmentId, courierId: adminId },
    adminId
  )

  const failedWithoutReason = await courierAdvance(
    order2.fulfillmentId,
    "failed_delivery"
  )
  check(
    "failed delivery requires a reason",
    failedWithoutReason.success === false,
    failedWithoutReason.message
  )

  const failedResult = await courierAdvance(order2.fulfillmentId, "failed_delivery", {
    failureReason: "مشتری در محل حاضر نبود",
    note: "تلاش اول",
  })
  check("failed delivery can be recorded", failedResult.success, failedResult.message)

  const failedDetail = await fulfillment.getFulfillmentDetail(
    order2.fulfillmentId
  )
  check(
    "failed delivery stores the reason and does not restore stock automatically",
    failedDetail?.status === "failed_delivery" &&
      failedDetail?.failureReason === "مشتری در محل حاضر نبود" &&
      (await stockOf(productB.id)) === 7
  )

  const deliveredFromFailed = await courierAdvance(
    order2.fulfillmentId,
    "delivered"
  )
  check(
    "failed shipment cannot jump directly to delivered",
    deliveredFromFailed.success === false
  )

  /* ================= CANCELLATION / RESTORATION ================= */

  const order3 = await createProcessingOrder(productB.id, null, 1)
  if (!order3.success) throw new Error(order3.message)

  await fulfillment.assignFulfillmentService(
    { fulfillmentId: order3.fulfillmentId, warehouseId: secondary.id },
    adminId
  )

  const stockBeforeCancel = await stockOf(productB.id)
  const secondaryBeforeCancel = await warehouseStockOf(
    secondary.id,
    productB.id
  )

  const cancellation = orderRepo.cancelOrderAsAdminRepository(
    order3.orderId,
    adminId,
    { paymentRefunded: true, note: "لغو تست" }
  )
  check("admin cancellation succeeds", cancellation.success, cancellation.message)

  check(
    "cancellation restores stock into the fulfillment warehouse",
    (await stockOf(productB.id)) === stockBeforeCancel + 1 &&
      (await warehouseStockOf(secondary.id, productB.id)) ===
        (secondaryBeforeCancel ?? 0) + 1
  )

  const cancelledFulfillment = await fulfillment.getFulfillmentDetail(
    order3.fulfillmentId
  )
  check(
    "cancellation closes the fulfillment record",
    cancelledFulfillment?.status === "canceled"
  )

  const doubleCancel = orderRepo.cancelOrderAsAdminRepository(
    order3.orderId,
    adminId,
    { paymentRefunded: true }
  )
  check(
    "double cancellation is rejected without double restoration",
    doubleCancel.success === false && (await stockOf(productB.id)) === stockBeforeCancel + 1
  )

  check(
    "aggregate equals warehouse allocations after cancellation",
    (await stockOf(productB.id)) === (await allWarehouseStockSum(productB.id))
  )

  /* ================= VARIANT RESERVATION / RESTORATION ================= */

  const order4 = await createProcessingOrder(
    productA.id,
    variant.variantId,
    2
  )
  if (!order4.success) throw new Error(order4.message)

  check(
    "variant order reserves variant stock, not base product stock",
    (await stockOf(productA.id, variant.variantId)) === 3 &&
      (await stockOf(productA.id)) === 13
  )

  await fulfillment.assignFulfillmentService(
    { fulfillmentId: order4.fulfillmentId, warehouseId: defaultWarehouse.id },
    adminId
  )

  const variantCancel = orderRepo.cancelOrderAsAdminRepository(
    order4.orderId,
    adminId,
    { paymentRefunded: true }
  )
  check("variant order can be canceled", variantCancel.success, variantCancel.message)
  check(
    "variant cancellation restores variant stock and warehouse allocation",
    (await stockOf(productA.id, variant.variantId)) === 5 &&
      (await warehouseStockOf(
        defaultWarehouse.id,
        productA.id,
        variant.variantId
      )) === 5
  )

  const oversell = customerRepo.createOrderFromCartRepository(
    customer.id,
    address,
    [{ productId: productA.id, variantId: variant.variantId, quantity: 6, unitPrice: 0 }],
    { method: "cod" }
  )
  check(
    "variant overselling is prevented",
    oversell.success === false &&
      (await stockOf(productA.id, variant.variantId)) === 5
  )

  /* ================= CONCURRENCY / CAS ================= */

  const aggregateA = await stockOf(productA.id)
  const movementsBeforeConflict = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.inventoryMovements)
    .then((rows) => Number(rows[0]?.total ?? 0))

  let conflictDetected = false
  try {
    db.transaction((tx) =>
      ledger.applyStockChangeTx(tx, {
        productId: productA.id,
        variantId: null,
        before: aggregateA - 1,
        after: aggregateA,
        reason: "STALE_CONCURRENT_TEST",
        sourceType: "adjustment",
        actorId: adminId,
      })
    )
  } catch (error) {
    conflictDetected =
      error instanceof Error && error.message === "INVENTORY_CONFLICT"
  }

  const movementsAfterConflict = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(schema.inventoryMovements)
    .then((rows) => Number(rows[0]?.total ?? 0))

  check(
    "stale concurrent stock update is rejected atomically",
    conflictDetected &&
      movementsAfterConflict === movementsBeforeConflict &&
      (await stockOf(productA.id)) === aggregateA
  )

  /* ================= AUDIT TRAIL ================= */

  const auditActions = await db
    .select({ action: schema.adminLogs.action })
    .from(schema.adminLogs)
    .where(
      sql`${schema.adminLogs.action} IN ('FULFILLMENT_ASSIGNED','FULFILLMENT_STATUS_CHANGED','INVENTORY_RECEIPT_CONFIRMED','INVENTORY_ADJUSTED','PRODUCT_VARIANT_CREATED')`
    )

  check(
    "admin audit log records fulfillment, inventory and variant operations",
    [
      "FULFILLMENT_ASSIGNED",
      "FULFILLMENT_STATUS_CHANGED",
      "INVENTORY_RECEIPT_CONFIRMED",
      "INVENTORY_ADJUSTED",
      "PRODUCT_VARIANT_CREATED",
    ].every((action) => auditActions.some((row) => row.action === action))
  )

  const fulfillmentHistory = await db
    .select({ eventType: schema.fulfillmentHistory.eventType })
    .from(schema.fulfillmentHistory)
    .where(eq(schema.fulfillmentHistory.fulfillmentId, order1.fulfillmentId))

  check(
    "full fulfillment history is retained",
    ["created", "assignment", "status_changed"].every((type) =>
      fulfillmentHistory.some((row) => row.eventType === type)
    )
  )

  const movementSources = await db
    .select({ sourceType: schema.inventoryMovements.sourceType })
    .from(schema.inventoryMovements)
    .where(eq(schema.inventoryMovements.productId, productB.id))

  check(
    "warehouse relocation is recorded as transfer movements",
    movementSources.some((row) => row.sourceType === "transfer")
  )

  /* ================= RESULTS ================= */

  const failed = results.filter((result) => !result.passed)

  for (const result of results) {
    console.log(`${result.passed ? "PASS" : "FAIL"} - ${result.name}`)
    if (!result.passed && result.detail) {
      console.log(`      ${result.detail}`)
    }
  }

  console.log(
    `\n${results.length - failed.length}/${results.length} checks passed`
  )

  const client = (db as unknown as { $client?: { close?: () => void } })
    .$client
  client?.close?.()

  if (fs.existsSync(testDb)) fs.unlinkSync(testDb)

  if (failed.length > 0) {
    process.exitCode = 1
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
