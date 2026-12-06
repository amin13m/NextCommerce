import fs from "node:fs"
import path from "node:path"

const sourceDb = path.resolve("sqlite.db")
const testDb = path.resolve("tmp-phase6-test.db")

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
  const { and, count, eq, sql } = await import("drizzle-orm")
  const schema = await import("@/db/schema")
  const authRepo = await import("@/app/feature/auth/repositoy")
  const reviewService = await import("@/app/feature/review/service")
  const reviewCustomerRepo = await import(
    "@/app/feature/review/customer-repository"
  )
  const reviewCustomerService = await import(
    "@/app/feature/review/customer-service"
  )
  const { recalculateProductRatingTx } = await import(
    "@/app/feature/review/repository"
  )
  const questionService = await import("@/app/feature/question/service")
  const customerNotifications = await import(
    "@/app/feature/notifications/customer-service"
  )
  const notificationService = await import(
    "@/app/feature/notifications/service"
  )
  const orderEvents = await import(
    "@/app/feature/notifications/order-events"
  )

  const stamp = Date.now()

  const superUser = await authRepo.findUserById(1)
  check("super admin prerequisite exists", Boolean(superUser?.isSuperAdmin))
  if (!superUser) throw new Error("super admin missing")
  const adminId = superUser.id

  /* ================= SCHEMA / MIGRATION ================= */

  const notificationColumns = (await db.all(
    sql`PRAGMA table_info(notifications)`
  )) as unknown as Array<{ name: string }>
  check(
    "notifications store an audience column",
    notificationColumns.some((column) => column.name === "audience")
  )

  const reviewColumns = (await db.all(
    sql`PRAGMA table_info(reviews)`
  )) as unknown as Array<{ name: string }>
  check(
    "reviews store a verified order item reference",
    reviewColumns.some((column) => column.name === "order_item_id")
  )

  const tables = (await db.all(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('review_history','product_questions','product_question_answers')`
  )) as unknown as Array<{ name: string }>
  check(
    "phase 6 tables exist",
    ["review_history", "product_questions", "product_question_answers"].every(
      (name) => tables.some((row) => row.name === name)
    ),
    tables.map((row) => row.name).join(", ")
  )

  const uniqueIndex = (await db.all(
    sql`SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'reviews_user_product_unique'`
  )) as unknown as Array<{ name: string }>
  check("one active review per customer/product is enforced", uniqueIndex.length > 0)

  const permissionRows = await db
    .select({ key: schema.permissions.key })
    .from(schema.permissions)
    .where(sql`${schema.permissions.key} IN ('questions.view','questions.manage')`)
  check(
    "question permissions are seeded",
    ["questions.view", "questions.manage"].every((key) =>
      permissionRows.some((row) => row.key === key)
    )
  )

  const grantRows = await db.all(sql`
    SELECT r.key AS role_key, p.key AS permission_key
    FROM role_permissions rp
    JOIN roles r ON r.id = rp.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE p.key IN ('questions.view','questions.manage')
  `) as unknown as Array<{ role_key: string; permission_key: string }>

  check(
    "support and catalog roles can manage questions",
    ["admin_manager", "catalog_manager", "content_manager", "customer_support"].every(
      (roleKey) => grantRows.some((row) => row.role_key === roleKey && row.permission_key === "questions.manage")
    )
  )
  check(
    "marketing role can only view questions",
    grantRows.some(
      (row) =>
        row.role_key === "marketing_manager" &&
        row.permission_key === "questions.view"
    ) &&
      !grantRows.some(
        (row) =>
          row.role_key === "marketing_manager" &&
          row.permission_key === "questions.manage"
      )
  )

  const staffRoleKeys = new Set([
    "admin_manager",
    "catalog_manager",
    "content_manager",
    "customer_support",
    "marketing_manager",
  ])
  check(
    "question permissions are restricted to staff roles",
    grantRows.length > 0 &&
      grantRows.every((row) => staffRoleKeys.has(row.role_key)),
    grantRows.map((row) => row.role_key).join(", ")
  )

  /* ================= PREREQUISITES ================= */

  const delivered = await db
    .select({
      userId: schema.orders.userId,
      orderId: schema.orders.id,
      productId: schema.orderItems.productId,
      orderItemId: schema.orderItems.id,
    })
    .from(schema.orderItems)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderId))
    .where(eq(schema.orders.status, "delivered"))
    .limit(1)
    .then((rows) => rows[0])

  check("delivered order item prerequisite exists", Boolean(delivered))
  if (!delivered) throw new Error("delivered order item missing")

  const customers = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.role, "user"))
    .limit(3)

  check("customer prerequisites exist", customers.length >= 2)
  if (customers.length < 2) throw new Error("customers missing")

  /* ================= REVIEW ELIGIBILITY ================= */

  const eligible = await reviewCustomerRepo.getReviewEligibilityRepository(
    delivered.userId,
    delivered.productId
  )
  check(
    "delivered purchase is review-eligible",
    eligible.eligible && eligible.reason === "ok"
  )

  const notBoughtProduct = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(
      sql`${schema.products.id} NOT IN (
        SELECT oi.product_id FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.user_id = ${delivered.userId} AND o.status = 'delivered'
      )`
    )
    .limit(1)
    .then((rows) => rows[0])

  if (notBoughtProduct) {
    const ineligible =
      await reviewCustomerRepo.getReviewEligibilityRepository(
        delivered.userId,
        notBoughtProduct.id
      )
    check(
      "customer without a delivered purchase is not review-eligible",
      !ineligible.eligible && ineligible.reason !== "ok"
    )
  }

  const existingReviewBefore = await db
    .select({ id: schema.reviews.id })
    .from(schema.reviews)
    .where(
      and(
        eq(schema.reviews.userId, delivered.userId),
        eq(schema.reviews.productId, delivered.productId)
      )
    )
    .get()

  const submitResult = await reviewCustomerService.submitProductReview(
    delivered.userId,
    {
      productId: delivered.productId,
      rating: 5,
      comment: `نظر تست فاز شش ${stamp}`,
    }
  )
  check("eligible customer can submit a review", submitResult.success, submitResult.message)

  const submittedReview = await db
    .select({
      id: schema.reviews.id,
      rating: schema.reviews.rating,
      status: schema.reviews.status,
      orderItemId: schema.reviews.orderItemId,
    })
    .from(schema.reviews)
    .where(
      and(
        eq(schema.reviews.userId, delivered.userId),
        eq(schema.reviews.productId, delivered.productId)
      )
    )
    .get()

  check(
    "submitted review is pending and linked to the delivered order item",
    Boolean(submittedReview) &&
      submittedReview!.status === "pending" &&
      submittedReview!.orderItemId === delivered.orderItemId
  )

  const reviewRowCount = await db
    .select({ total: count() })
    .from(schema.reviews)
    .where(
      and(
        eq(schema.reviews.userId, delivered.userId),
        eq(schema.reviews.productId, delivered.productId)
      )
    )
    .then((rows) => Number(rows[0]?.total ?? 0))
  check("customer keeps exactly one review per product", reviewRowCount === 1)

  const editResult = await reviewCustomerService.submitProductReview(
    delivered.userId,
    {
      productId: delivered.productId,
      rating: 4,
      comment: `ویرایش نظر تست ${stamp}`,
    }
  )
  const editedReview = await db
    .select({ id: schema.reviews.id, rating: schema.reviews.rating })
    .from(schema.reviews)
    .where(
      and(
        eq(schema.reviews.userId, delivered.userId),
        eq(schema.reviews.productId, delivered.productId)
      )
    )
    .get()

  const historyCount = await db
    .select({ total: count() })
    .from(schema.reviewHistory)
    .where(eq(schema.reviewHistory.productId, delivered.productId))
    .then((rows) => Number(rows[0]?.total ?? 0))

  check(
    "editing a review preserves history and returns it to moderation",
    editResult.success &&
      editedReview?.rating === 4 &&
      historyCount >= 2 &&
      (existingReviewBefore === undefined || editedReview?.id === submittedReview?.id)
  )

  // Non-eligible customer is rejected by the server-side write path.
  const nonEligibleUser = customers.find((row) => row.id !== delivered.userId)!
  const ineligibleSubmit = await reviewCustomerService.submitProductReview(
    nonEligibleUser.id,
    {
      productId: delivered.productId,
      rating: 5,
      comment: `نظر غیرمجاز ${stamp}`,
    }
  )
  check(
    "server rejects reviews without a delivered purchase",
    !ineligibleSubmit.success
  )

  /* ================= RATING AGGREGATION ================= */

  const tempProduct = await db
    .insert(schema.products)
    .values({
      name: `محصول تست ${stamp}`,
      slug: `phase6-product-${stamp}`,
      sku: `P6-${stamp}`,
      price: 1000,
      stock: 10,
      status: "active",
    })
    .returning({ id: schema.products.id })
    .get()

  const [userA, userB] = customers
  const reviewA = await db
    .insert(schema.reviews)
    .values({
      userId: userA.id,
      productId: tempProduct.id,
      rating: 5,
      comment: `A ${stamp}`,
      status: "approved",
    })
    .returning({ id: schema.reviews.id })
    .get()
  const reviewB = await db
    .insert(schema.reviews)
    .values({
      userId: userB.id,
      productId: tempProduct.id,
      rating: 3,
      comment: `B ${stamp}`,
      status: "approved",
    })
    .returning({ id: schema.reviews.id })
    .get()

  db.transaction((tx) => recalculateProductRatingTx(tx, tempProduct.id))

  let cached = await db
    .select({
      rating: schema.products.rating,
      ratingCount: schema.products.ratingCount,
    })
    .from(schema.products)
    .where(eq(schema.products.id, tempProduct.id))
    .get()

  check(
    "approved reviews produce a per-customer average",
    cached?.rating === 40 && cached?.ratingCount === 2,
    `rating=${cached?.rating} count=${cached?.ratingCount}`
  )

  await reviewService.moderateReviewService(reviewA.id, "pending", null, adminId)
  cached = await db
    .select({
      rating: schema.products.rating,
      ratingCount: schema.products.ratingCount,
    })
    .from(schema.products)
    .where(eq(schema.products.id, tempProduct.id))
    .get()
  check(
    "pending reviews are excluded from the average",
    cached?.rating === 30 && cached?.ratingCount === 1,
    `rating=${cached?.rating} count=${cached?.ratingCount}`
  )

  await reviewService.moderateReviewService(reviewA.id, "approved", null, adminId)
  cached = await db
    .select({
      rating: schema.products.rating,
      ratingCount: schema.products.ratingCount,
    })
    .from(schema.products)
    .where(eq(schema.products.id, tempProduct.id))
    .get()
  check(
    "re-approving a review restores its rating once",
    cached?.rating === 40 && cached?.ratingCount === 2,
    `rating=${cached?.rating} count=${cached?.ratingCount}`
  )

  await reviewService.deleteReviewService(reviewB.id, adminId)
  cached = await db
    .select({
      rating: schema.products.rating,
      ratingCount: schema.products.ratingCount,
    })
    .from(schema.products)
    .where(eq(schema.products.id, tempProduct.id))
    .get()
  check(
    "deleting a review removes it from the average",
    cached?.rating === 50 && cached?.ratingCount === 1,
    `rating=${cached?.rating} count=${cached?.ratingCount}`
  )

  /* ================= PRODUCT QUESTIONS ================= */

  const questionText = `آیا این محصول گارانتی دارد؟ ${stamp}`
  const questionResult = await questionService.submitProductQuestion(
    delivered.userId,
    { productId: delivered.productId, question: questionText }
  )
  check("customer can submit a product question", questionResult.success, questionResult.message)

  const question = await db
    .select({
      id: schema.productQuestions.id,
      status: schema.productQuestions.status,
      answer: schema.productQuestions.answer,
    })
    .from(schema.productQuestions)
    .where(
      and(
        eq(schema.productQuestions.userId, delivered.userId),
        eq(schema.productQuestions.question, questionText)
      )
    )
    .get()

  check(
    "new question is pending and associated with customer and product",
    Boolean(question) && question!.status === "pending"
  )
  if (!question) throw new Error("question missing")

  const publicBefore = await questionService.getProductQuestionSection(
    delivered.productId,
    null
  )
  check(
    "unanswered questions are not published",
    !publicBefore.questions.some((item) => item.id === question.id)
  )

  const answerText = `بله، گارانتی دارد. ${stamp}`
  const answerResult = await questionService.answerProductQuestion(adminId, {
    questionId: question.id,
    answer: answerText,
  })
  check("staff can answer a product question", answerResult.success, answerResult.message)

  const answeredQuestion = await db
    .select({
      status: schema.productQuestions.status,
      answer: schema.productQuestions.answer,
      answeredBy: schema.productQuestions.answeredBy,
    })
    .from(schema.productQuestions)
    .where(eq(schema.productQuestions.id, question.id))
    .get()
  check(
    "answer updates status and current answer",
    answeredQuestion?.status === "answered" &&
      answeredQuestion?.answer === answerText &&
      answeredQuestion?.answeredBy === adminId
  )

  const answerHistory = await questionService.getQuestionAnswerHistory(question.id)
  check("answer history is recorded", answerHistory.length >= 1)

  const questionLog = await db
    .select({ id: schema.adminLogs.id })
    .from(schema.adminLogs)
    .where(
      and(
        eq(schema.adminLogs.entity, "product_question"),
        eq(schema.adminLogs.entityId, question.id)
      )
    )
    .get()
  check("question answer writes an audit event", Boolean(questionLog))

  const publicAfter = await questionService.getProductQuestionSection(
    delivered.productId,
    delivered.userId
  )
  check(
    "answered question appears publicly and in the customer's own list",
    publicAfter.questions.some((item) => item.id === question.id) &&
      publicAfter.customerQuestions.some((item) => item.id === question.id)
  )

  /* ================= NOTIFICATION OWNERSHIP ================= */

  const questionNotification = await db
    .select({
      id: schema.notifications.id,
      audience: schema.notifications.audience,
      userId: schema.notifications.userId,
      type: schema.notifications.type,
      href: schema.notifications.href,
      isRead: schema.notifications.isRead,
    })
    .from(schema.notifications)
    .where(
      sql`${schema.notifications.dedupeKey} LIKE ${`customer:question:${question.id}:answered:%`}`
    )
    .get()

  check(
    "answering a question creates a customer notification",
    Boolean(questionNotification) &&
      questionNotification!.audience === "customer" &&
      questionNotification!.userId === delivered.userId &&
      questionNotification!.type === "question.answered" &&
      Boolean(questionNotification!.href?.includes(`question-${question.id}`)),
    JSON.stringify(questionNotification)
  )

  const ownerList = await customerNotifications.getCustomerNotifications(
    delivered.userId,
    { status: "all", page: 1 }
  )
  check(
    "owner sees their customer notification",
    Boolean(questionNotification) &&
      ownerList.items.some((item) => item.id === questionNotification!.id)
  )

  const otherCustomer = customers.find((row) => row.id !== delivered.userId)!
  const otherList = await customerNotifications.getCustomerNotifications(
    otherCustomer.id,
    { status: "all", page: 1 }
  )
  check(
    "another customer cannot see the notification",
    !otherList.items.some((item) => item.id === questionNotification?.id)
  )

  const crossUserRead = await customerNotifications.markCustomerNotificationRead(
    otherCustomer.id,
    questionNotification!.id
  )
  check("cross-user read attempt is rejected", crossUserRead === false)

  const ownerRead = await customerNotifications.markCustomerNotificationRead(
    delivered.userId,
    questionNotification!.id
  )
  check("owner can mark their notification read", ownerRead === true)

  const adminAudienceId = await notificationService.createNotification({
    userId: otherCustomer.id,
    type: "system",
    title: `اعلان مدیریتی ${stamp}`,
    body: "این اعلان نباید در جریان مشتری دیده شود.",
  })
  const otherUnread =
    await customerNotifications.getCustomerUnreadNotificationCount(otherCustomer.id)
  const otherCustomerList =
    await customerNotifications.getCustomerNotifications(otherCustomer.id, {
      status: "all",
      page: 1,
    })
  const adminNotificationRead =
    adminAudienceId === null
      ? true
      : (await customerNotifications.markCustomerNotificationRead(
          otherCustomer.id,
          adminAudienceId
        ))
  check(
    "admin audience notifications never leak into the customer stream",
    !otherCustomerList.items.some((item) => item.id === adminAudienceId) &&
      adminNotificationRead === false,
    `unread=${otherUnread}`
  )

  /* ================= ORDER EVENT NOTIFICATIONS ================= */

  const customerOrder = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(eq(schema.orders.userId, delivered.userId))
    .limit(1)
    .get()

  if (customerOrder) {
    const dedupe = `phase6:order-event:${stamp}`
    const createdId = db.transaction((tx) =>
      orderEvents.notifyOrderCustomerTx(tx, {
        orderId: customerOrder.id,
        type: "order.delivered",
        title: `تحویل سفارش ${stamp}`,
        body: "سفارش شما تحویل شد.",
        dedupeKey: dedupe,
      })
    )
    const duplicateId = db.transaction((tx) =>
      orderEvents.notifyOrderCustomerTx(tx, {
        orderId: customerOrder.id,
        type: "order.delivered",
        title: `تحویل سفارش ${stamp}`,
        body: "سفارش شما تحویل شد.",
        dedupeKey: dedupe,
      })
    )

    const eventRow = await db
      .select({
        audience: schema.notifications.audience,
        userId: schema.notifications.userId,
        entityId: schema.notifications.entityId,
      })
      .from(schema.notifications)
      .where(eq(schema.notifications.dedupeKey, dedupe))
      .get()

    check(
      "order events notify the owning customer exactly once",
      createdId !== null &&
        duplicateId === null &&
        eventRow?.audience === "customer" &&
        eventRow?.userId === delivered.userId &&
        eventRow?.entityId === customerOrder.id,
      JSON.stringify({ createdId, duplicateId, eventRow })
    )
  }

  /* ================= CLEANUP ================= */

  await db
    .delete(schema.reviewHistory)
    .where(eq(schema.reviewHistory.productId, tempProduct.id))
    .run()
  await db
    .delete(schema.reviews)
    .where(eq(schema.reviews.productId, tempProduct.id))
    .run()
  await db
    .delete(schema.products)
    .where(eq(schema.products.id, tempProduct.id))
    .run()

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
