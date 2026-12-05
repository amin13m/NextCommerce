import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-phase5-test.db")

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
  const { eq, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const defaults = await import("@/app/feature/rbac/defaults")
  const couponService = await import("@/app/feature/coupon/service")
  const reviewService = await import("@/app/feature/review/service")
  const tagService = await import("@/app/feature/tag/admin-service")
  const customerService = await import("@/app/feature/customer/admin-service")
  const moduleService = await import("@/app/feature/module/service")
  const bannerService = await import("@/app/feature/banner/service")
  const reportService = await import("@/app/feature/report/service")
  const messageService = await import("@/app/feature/message/service")

  const stamp = Date.now()

  const superUser = await authRepo.findUserById(1)
  check("super admin prerequisite exists", Boolean(superUser?.isSuperAdmin))
  if (!superUser) throw new Error("super admin missing")
  const adminId = superUser.id

  const customer = await db
    .select({ id: schema.users.id, name: schema.users.name, wallet: schema.users.wallet })
    .from(schema.users)
    .where(eq(schema.users.role, "user"))
    .limit(1)
    .then((rows) => rows[0])

  check("customer prerequisite exists", Boolean(customer))
  if (!customer) throw new Error("customer missing")

  /* ================= SCHEMA / MIGRATION ================= */

  const tables = (await db.all(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('brands','banners','wallet_transactions','contact_messages','message_replies','coupon_usages','tags','product_tags')`
  )) as unknown as Array<{ name: string }>

  check(
    "phase 5 tables exist",
    [
      "brands",
      "banners",
      "wallet_transactions",
      "contact_messages",
      "message_replies",
      "coupon_usages",
      "tags",
      "product_tags",
    ].every((name) => tables.some((row) => row.name === name)),
    tables.map((row) => row.name).join(", ")
  )

  const orderColumns = (await db.all(
    sql`PRAGMA table_info(orders)`
  )) as unknown as Array<{ name: string }>

  check(
    "orders store coupon snapshot columns",
    ["subtotal", "discount_total", "coupon_id", "coupon_code"].every((name) =>
      orderColumns.some((column) => column.name === name)
    )
  )

  const legacyBrands = await db
    .select({ id: schema.products.id, brand: schema.products.brand, brandId: schema.products.brandId })
    .from(schema.products)
    .where(sql`${schema.products.brand} IS NOT NULL AND ${schema.products.brand} <> ''`)
    .limit(50)

  check(
    "legacy product brands are backfilled to first-class brands",
    legacyBrands.length > 0 && legacyBrands.every((row) => row.brandId !== null),
    `${legacyBrands.filter((row) => row.brandId === null).length} unlinked`
  )

  const permissionRows = await db
    .select({ key: schema.permissions.key })
    .from(schema.permissions)
    .where(
      sql`${schema.permissions.key} IN ('discounts.manage','reviews.update','reviews.delete','media.view','media.upload','media.delete','tags.manage','content.manage','modules.manage','customers.wallet','reports.export','messages.manage')`
    )

  check(
    "phase 5 permissions are seeded",
    [
      "discounts.manage",
      "reviews.update",
      "reviews.delete",
      "media.view",
      "media.upload",
      "media.delete",
      "tags.manage",
      "content.manage",
      "modules.manage",
      "customers.wallet",
      "reports.export",
      "messages.manage",
    ].every((key) => permissionRows.some((row) => row.key === key)),
    `${permissionRows.length} keys`
  )

  const roleByKey = new Map(defaults.DEFAULT_ROLES.map((role) => [role.key, role]))
  const allows = (roleKey: string, permission: string) =>
    Boolean(roleByKey.get(roleKey)?.permissions.includes(permission))

  check(
    "marketing role can manage coupons but cannot manage staff",
    allows("marketing_manager", "discounts.manage") &&
      !allows("marketing_manager", "staff.manage")
  )
  check(
    "support role can reply to messages but cannot manage modules",
    allows("customer_support", "messages.manage") &&
      !allows("customer_support", "modules.manage")
  )

  /* ================= COUPONS ================= */

  const code = `P5${stamp}`
  const created = await couponService.createCouponService(
    {
      code,
      description: "کد تست فاز پنج",
      percent: 20,
      minOrderAmount: 50_000,
      maxUsage: 2,
      perUserLimit: 1,
      isActive: true,
    },
    adminId
  )
  check("coupon can be created and audited", created.success, created.message)

  const duplicate = await couponService.createCouponService(
    { code: code.toLowerCase(), percent: 10 },
    adminId
  )
  check("coupon code is unique (case-insensitive)", !duplicate.success)

  const tooSmall = await couponService.validateCouponForCheckout(code, customer.id, 10_000)
  check("coupon enforces minimum order amount", !tooSmall.ok)

  const valid = await couponService.validateCouponForCheckout(code, customer.id, 100_000)
  check(
    "coupon computes percentage discount on subtotal",
    valid.ok && valid.discountAmount === 20_000 && valid.total === 80_000,
    valid.ok ? `discount ${valid.discountAmount}` : valid.message
  )

  const couponRow = await db
    .select({ id: schema.coupons.id })
    .from(schema.coupons)
    .where(eq(schema.coupons.code, code))
    .limit(1)
    .then((rows) => rows[0])

  if (couponRow) {
    await db.insert(schema.couponUsages).values({
      couponId: couponRow.id,
      userId: customer.id,
      orderId: null,
      discountAmount: 20_000,
      usedAt: new Date(),
    })
  }

  const perUser = await couponService.validateCouponForCheckout(code, customer.id, 100_000)
  check("coupon enforces per-customer usage limit", !perUser.ok)

  const deactivated = couponRow
    ? await couponService.setCouponActiveService(couponRow.id, false, adminId)
    : { success: false, message: "missing" }
  check("coupon can be deactivated", deactivated.success, deactivated.message)

  const inactiveValidation = await couponService.validateCouponForCheckout(code, customer.id, 100_000)
  check("inactive coupon is rejected at checkout", !inactiveValidation.ok)

  /* ================= REVIEWS ================= */

  const product = await db
    .insert(schema.products)
    .values({
      name: `محصول تست نظرات ${stamp}`,
      slug: `phase5-review-${stamp}`,
      sku: `P5-REV-${stamp}`,
      price: 120_000,
      stock: 5,
      status: "active",
      rating: 0,
      ratingCount: 0,
    })
    .returning({ id: schema.products.id })
    .get()

  const review = await db
    .insert(schema.reviews)
    .values({
      userId: customer.id,
      productId: product.id,
      rating: 4,
      comment: "نظر تست فاز پنج",
      status: "pending",
      createdAt: new Date(),
    })
    .returning({ id: schema.reviews.id })
    .get()

  const approved = await reviewService.moderateReviewService(
    review.id,
    "approved",
    "تأیید تست",
    adminId
  )
  check("review can be approved", approved.success, approved.message)

  const aggregation = await db
    .select({ rating: schema.products.rating, count: schema.products.ratingCount })
    .from(schema.products)
    .where(eq(schema.products.id, product.id))
    .limit(1)
    .then((rows) => rows[0])

  check(
    "approving a review updates cached product rating",
    aggregation?.rating === 40 && aggregation?.count === 1,
    JSON.stringify(aggregation)
  )

  const rejected = await reviewService.moderateReviewService(
    review.id,
    "rejected",
    "رد تست",
    adminId
  )
  const afterReject = await db
    .select({ rating: schema.products.rating, count: schema.products.ratingCount })
    .from(schema.products)
    .where(eq(schema.products.id, product.id))
    .limit(1)
    .then((rows) => rows[0])

  check(
    "rejecting a review recomputes rating aggregation",
    rejected.success && afterReject?.count === 0,
    JSON.stringify(afterReject)
  )

  /* ================= TAGS / BRANDS ================= */

  const tagA = await db
    .insert(schema.tags)
    .values({ name: `تگ الف ${stamp}`, slug: `tag-a-${stamp}` })
    .returning({ id: schema.tags.id })
    .get()
  const tagB = await db
    .insert(schema.tags)
    .values({ name: `تگ ب ${stamp}`, slug: `tag-b-${stamp}` })
    .returning({ id: schema.tags.id })
    .get()

  await db.insert(schema.productTags).values({ productId: product.id, tagId: tagA.id })

  const renamed = await tagService.renameTagService(tagB.id, `تگ ب ویرایش ${stamp}`, adminId)
  check("tag can be renamed", renamed.success, renamed.message)

  const merged = await tagService.mergeTagsService(tagA.id, tagB.id, adminId)
  const movedTag = await db
    .select({ tagId: schema.productTags.tagId })
    .from(schema.productTags)
    .where(eq(schema.productTags.productId, product.id))
    .limit(1)
    .then((rows) => rows[0])

  check(
    "merging tags moves product associations to the target",
    merged.success && movedTag?.tagId === tagB.id,
    merged.message
  )

  /* ================= CUSTOMER WALLET LEDGER ================= */

  const beforeWallet = await db
    .select({ wallet: schema.users.wallet })
    .from(schema.users)
    .where(eq(schema.users.id, customer.id))
    .limit(1)
    .then((rows) => Number(rows[0]?.wallet ?? 0))

  const credit = await customerService.adjustCustomerWalletService(
    customer.id,
    { amount: 25_000, reason: "هدیه تست فاز پنج" },
    adminId
  )
  check("wallet credit succeeds", credit.success, credit.message)

  const ledger = await customerService.getWalletHistoryService(customer.id)
  check(
    "wallet adjustment creates an immutable ledger entry",
    ledger.some((entry) => entry.amount === 25_000 && entry.balanceAfter === beforeWallet + 25_000),
    `${ledger.length} entries`
  )

  const overdraw = await customerService.adjustCustomerWalletService(
    customer.id,
    { amount: -(beforeWallet + 25_000 + 1_000_000), reason: "برداشت بیش از موجودی" },
    adminId
  )
  check("wallet overdraw is rejected", !overdraw.success, overdraw.message)

  /* ================= MODULES ================= */

  const states = await moduleService.getModuleStates()
  check("module registry exposes availability state", states.length >= 20)

  const actor = superUser as unknown as Parameters<typeof moduleService.setModuleEnabled>[2]

  const blockedDisable = await moduleService.setModuleEnabled("products", false, actor)
  check(
    "module with enabled dependents cannot be disabled",
    !blockedDisable.success,
    blockedDisable.message
  )

  const disabled = await moduleService.setModuleEnabled("reviews", false, actor)
  check("leaf module can be disabled without deleting data", disabled.success, disabled.message)
  check(
    "disabled module is reported as unavailable",
    (await moduleService.isModuleEnabled("reviews")) === false
  )
  check(
    "disabling a module keeps its data",
    (
      await db
        .select({ value: sql<number>`COUNT(*)` })
        .from(schema.reviews)
    )[0].value > 0
  )

  const reenabled = await moduleService.setModuleEnabled("reviews", true, actor)
  check("module can be re-enabled", reenabled.success, reenabled.message)

  /* ================= BANNERS ================= */

  const banner = await bannerService.createBannerService(
    {
      title: `بنر تست ${stamp}`,
      subtitle: "زیرعنوان تست",
      imageUrl: "/uploads/test-banner.webp",
      placement: "hero",
      isActive: true,
      sortOrder: 0,
    },
    adminId
  )
  check("banner can be created", banner.success, banner.message)

  const activeHero = await bannerService.getActiveBanners("hero")
  check(
    "active banner is served to the storefront fallback",
    activeHero.some((item) => item.title === `بنر تست ${stamp}`)
  )

  if (banner.success && banner.bannerId) {
    await bannerService.deleteBannerService(banner.bannerId, adminId)
  }

  /* ================= MESSAGES / REPORTS ================= */

  const contact = await messageService.createContactMessageService({
    userId: customer.id,
    name: "کاربر تست",
    email: `phase5-${stamp}@example.com`,
    phone: "09120000000",
    subject: "موضوع تست فاز پنج",
    message: "متن پیام تست برای صندوق پشتیبانی.",
  })
  check("public contact form creates an inbox message", contact.success, contact.message)

  const inbox = await messageService.getAdminMessages({ search: "فاز پنج", page: 1 })
  check(
    "contact message appears in the admin inbox",
    inbox.items.some((item) => item.subject === "موضوع تست فاز پنج")
  )

  const range = reportService.parseReportRange({
    from: new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10),
    to: new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  })
  const dashboard = await reportService.getDashboardReport(range)
  check(
    "reports aggregate sales, inventory and operations",
    typeof dashboard.sales.orderCount === "number" &&
      typeof dashboard.inventory.totalProducts === "number" &&
      Array.isArray(dashboard.operations.fulfillment)
  )

  const csv = await reportService.buildCsvExport("orders", range)
  check(
    "CSV export includes UTF-8 BOM and localized header",
    csv.startsWith("\uFEFF") && csv.includes("شناسه") && csv.includes("مشتری")
  )

  /* ================= RESULTS ================= */

  const failed = results.filter((result) => !result.passed)

  for (const result of results) {
    console.log(`${result.passed ? "PASS" : "FAIL"} - ${result.name}`)
    if (!result.passed && result.detail) {
      console.log(`      ${result.detail}`)
    }
  }

  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)

  const client = (db as unknown as { $client?: { close?: () => void } }).$client
  client?.close?.()

  if (fs.existsSync(testDb)) fs.unlinkSync(testDb)

  if (failed.length > 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
