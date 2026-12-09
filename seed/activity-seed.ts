import { fakerFA as faker } from "@faker-js/faker"
import { and, eq, inArray, isNull, like, sql } from "drizzle-orm"

import { db } from "@/db"
import {
  addresses,
  adminLogs,
  carts,
  cartItems,
  categories,
  contactMessages,
  couponUsages,
  coupons,
  customerNotes,
  fulfillmentHistory,
  fulfillments,
  inventoryCountItems,
  inventoryCounts,
  inventoryMovements,
  inventoryReceipts,
  messageReplies,
  notifications,
  orderItems,
  orderStatusHistory,
  orders,
  paymentEvents,
  payments,
  productCategories,
  productQuestionAnswers,
  productQuestions,
  products,
  reviewHistory,
  reviews,
  roles,
  sessions,
  staffProfiles,
  storeSettings,
  taskHistory,
  tasks,
  userRoles,
  users,
  walletTransactions,
  warehouseStock,
  warehouses,
  wishlist,
} from "@/db/schema"
import { hashPassword } from "@/app/feature/auth/password"
import { recalculateProductRatingTx } from "@/app/feature/review/repository"

/**
 * Simulated store activity for the last seven days.
 *
 * Everything here is namespaced by the `@test.local` e-mail domain and the
 * `demo:` dedupe-key prefix, so `resetDemoActivity()` can remove generated
 * activity without ever touching real customers, orders or products.
 * The catalog seed (`seedCatalog`) stays completely separate and never calls
 * into this module.
 */

export const ACTIVITY_VERSION = "2026-12-w1"
const DEMO_EMAIL_DOMAIN = "@test.local"
const SEED_MARKER = "demo.activity.version"

const DEMO_CUSTOMER_COUNT = 30
const DEMO_USER_TAG = "demo-activity"

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/* -------------------------------------------------------------------------- */
/*  Time                                                                      */
/* -------------------------------------------------------------------------- */

const NOW = new Date()
const START = new Date(NOW)
START.setHours(8, 0, 0, 0)
START.setDate(START.getDate() - 6)

function at(dayIndex: number, hour: number, minute = 0) {
  const date = new Date(START)
  date.setDate(date.getDate() + dayIndex)
  date.setHours(hour, minute, 0, 0)
  return date
}

function plus(base: Date, hours: number, minutes = 0) {
  return new Date(base.getTime() + hours * 3600000 + minutes * 60000)
}

function clamp(date: Date) {
  const limit = NOW.getTime() - 5 * 60000
  return new Date(Math.min(date.getTime(), limit))
}

function roundThousand(value: number) {
  return Math.round(value / 1000) * 1000
}

/* -------------------------------------------------------------------------- */
/*  Deterministic content                                                     */
/* -------------------------------------------------------------------------- */

const CUSTOMER_NAMES = [
  "سارا احمدی", "محمد کریمی", "نگار موسوی", "امیر توکلی", "الهام رضایی",
  "پویا شریفی", "مریم حیدری", "کامران فتحی", "شیما اکبری", "بابک نیکو",
  "رها صادقی", "علی مقدم", "تینا فراهانی", "سعید بهرامی", "آیدا نوری",
  "حسین خانی", "پریسا سلیمی", "رامتین آذری", "نازنین قریشی", "مانی رستگار",
  "زهرا صفری", "آرش کیانی", "هستی دهقان", "فرزاد عباسی", "نیکی گلستانی",
  "بهرام ملکی", "سپیده اخوان", "یاسین نظری", "غزل امیدی", "سامان یزدانی",
]

const CITIES = ["تهران", "مشهد", "اصفهان", "شیراز", "تبریز", "کرج", "اهواز", "رشت"]
const STREETS = [
  "خیابان ولیعصر، کوچه بهار، پلاک ۱۲",
  "بلوار فردوسی، نبش کوچه ۵، پلاک ۸",
  "خیابان امام رضا، کوچه لاله، پلاک ۲۴",
  "بلوار سجاد، نبش چهارراه گل، پلاک ۳۱",
  "خیابان شریعتی، کوچه یاس، پلاک ۷",
  "میدان انقلاب، خیابان دانشگاه، پلاک ۴۵",
  "بلوار وکیل‌آباد، کوچه صبا، پلاک ۱۸",
  "خیابان مطهری، کوچه بهاران، پلاک ۹",
]

const COMMENT_POSITIVE = [
  "بعد از دو هفته استفاده می‌تونم بگم واقعاً ارزش خرید داشت. کیفیت ساخت بالاست و دقیقاً همون چیزی بود که انتظار داشتم.",
  "بسته‌بندی سالم رسید و ارسال هم سریع بود. کیفیت محصول در این رده قیمتی واقعاً خوبه، به دوستانم هم پیشنهاد دادم.",
  "همون مدلی بود که می‌خواستم. کار کردن با هاش راحته و تا حالا هیچ مشکلی نداشته.",
  "کیفیتش عالیه، از خریدم راضی‌ام. پشتیبانی هم موقع سؤال درباره تکمیل خرید خیلی خوب جواب داد.",
  "برای استفاده روزمره انتخاب درستیه. باتری/کارایی‌اش همون‌طور که تو توضیحات نوشته شده بود.",
  "چند روزی هست که دارم استفاده می‌کنم و واقعاً راضی‌ام. ساختش محکمه و حس ارزون بودن نداره.",
  "قیمت مناسب و کیفیت قابل قبول. ارسالش هم یک روزه انجام شد.",
  "انتظارم کمتر بود ولی واقعاً بهتر از چیزی بود که فکر می‌کردم. ممنون از فروشگاه.",
]

const COMMENT_NEUTRAL = [
  "محصول خوبه ولی به نظرم قیمتش کمی بالاست. کارکردش بدون ایرازه اما می‌شد بهتر هم باشه.",
  "کیفیتش متوسطه. برای کارهای ساده مناسبه ولی برای استفاده حرفه‌ای پیشنهاد نمی‌کنم.",
  "راضی‌ام اما بسته‌بندی خیلی ساده بود و کارتن کمی له شده رسید. خود محصول سالم بود.",
  "رنگش با تصویر کمی تفاوت داشت، ولی از نظر کارکرد مشکلی نداره.",
  "کارایی‌اش خوبه ولی دفترچه راهنمای فارسی نداشت و کمی طول کشید تا راه‌اندازی‌اش کنم.",
  "همون‌طور که انتظار داشتم نبود ولی در کل قابل قبوله و نگهش داشتم.",
]

const COMMENT_NEGATIVE = [
  "متأسفانه بعد از چند روز استفاده دچار مشکل شد. پیگیری کردم و روند مرجوعی کمی طولانی بود.",
  "کیفیت ساخت پایین‌تر از قیمتش بود. انتظار بیشتری داشتم و پیشنهاد نمی‌کنم.",
  "با توضیحات صفحه محصول تفاوت داشت. ترجیح دادم مرجوع کنم.",
  "ارسالش دیر شد و وقتی رسید، جعبه باز شده بود. خود محصول کار می‌کرد ولی تجربه خوبی نبود.",
]

function commentFor(rating: number) {
  if (rating >= 4) return faker.helpers.arrayElement(COMMENT_POSITIVE)
  if (rating === 3) return faker.helpers.arrayElement(COMMENT_NEUTRAL)
  return faker.helpers.arrayElement(COMMENT_NEGATIVE)
}

const QUESTIONS = [
  "گارانتی این محصول چند ساله و توسط کدوم شرکت ارائه می‌شه؟",
  "این مدل با شارژرهای ۲۵ واتی هم شارژ می‌شه یا فقط شارژر اصلی لازمه؟",
  "ابعاد و وزن دقیقش چقدره؟ برای حمل روزانه مناسبه؟",
  "رنگ‌های موجود همین‌هایی هست که در صفحه نمایش داده می‌شه یا رنگ دیگه‌ای هم دارید؟",
  "اگه امروز سفارش بدم، چه روزی به دستم می‌رسه؟",
  "امکان پرداخت در محل برای این محصول وجود داره؟",
  "این محصول با ویندوز ۱۱ سازگاره؟ درایور خاصی لازم داره؟",
  "قطعات یدکی و فیلترهای مصرفی‌اش در بازار پیدا می‌شه؟",
  "نسخه رسمی بازار ایرانه یا وارداتی؟ گارانتی معتبر داره؟",
  "برای استفاده مداوم روزانه تا چه مدت باتری‌اش جواب می‌ده؟",
  "بسته‌بندی شامل چه لوازم جانبی‌ایه؟ کابل و آداپتور هم داره؟",
  "این مدل با گوشی‌های اندروید و آیفون هر دو کار می‌کنه؟",
]

const ANSWER_SPECS =
  "مشخصات فنی کامل در جدول مشخصات همین صفحه درج شده است؛ ابعاد، وزن و ظرفیت‌ها بر اساس برگه داده رسمی سازنده است. اگر مورد خاصی مد نظرتان است بفرمایید تا دقیق‌تر راهنمایی کنیم."
const ANSWER_WARRANTY =
  "این محصول با گارانتی رسمی شرکتی ارائه می‌شود و کارت گارانتی همراه بسته‌بندی ارسال می‌گردد. خدمات پس از فروش از طریق نمایندگی‌های مجاز در سراسر کشور انجام می‌شود."
const ANSWER_STOCK =
  "موجودی این مدل در انبار تهران موجود است و سفارش‌های ثبت‌شده تا ساعت ۱۴ همان روز پردازش می‌شوند. تحویل در تهران معمولاً ۲۴ تا ۴۸ ساعت و در شهرستان ۲ تا ۴ روز کاری است."
const ANSWER_COMPAT =
  "بله، این مدل با دستگاه‌های دارای بلوتوث/درگاه استاندارد سازگار است و برای استفاده با اندروید و iOS مشکلی ندارد. راهنمای جفت‌سازی داخل جعبه قرار دارد."
const ANSWER_PAYMENT =
  "پرداخت در محل برای این محصول و شهرهای تحت پوشش پیک فعال است. در صفحه نهایی سفارش، گزینه پرداخت در محل را انتخاب کنید تا مبلغ هنگام تحویل دریافت شود."
const ANSWER_USAGE =
  "برای استفاده روزانه طراحی شده است. در صورت رعایت نکات دفترچه راهنما، عملکرد پایدار خواهد بود. در صورت بروز هرگونه مشکل، از بخش پشتیبانی تیکت ثبت کنید."

const ANSWERS = [
  ANSWER_SPECS,
  ANSWER_WARRANTY,
  ANSWER_STOCK,
  ANSWER_COMPAT,
  ANSWER_PAYMENT,
  ANSWER_USAGE,
]

const CONTACT_SUBJECTS = [
  "پیگیری وضعیت سفارش",
  "سؤال درباره مشخصات محصول",
  "درخواست تغییر آدرس تحویل",
  "مشکل در پرداخت آنلاین",
  "درخواست فاکتور رسمی",
  "تأخیر در ارسال سفارش",
  "درخواست مرجوعی",
  "هماهنگی زمان تحویل",
]

const CONTACT_BODIES = [
  "سلام، سفارش من چند روزه در وضعیت پردازش مانده و کد رهگیری هم دریافت نکردم. لطفاً پیگیری کنید.",
  "سلام، می‌خواستم بدانم این محصول برای استفاده در فضای کوچک مناسب است یا نسخه بزرگ‌تر را پیشنهاد می‌کنید؟",
  "سلام، آدرس تحویل من تغییر کرده. امکان اصلاح آدرس قبل از ارسال وجود دارد؟",
  "سلام، مبلغ از حسابم کم شد ولی سفارش تأیید نشد. لطفاً بررسی کنید.",
  "سلام، برای خرید سازمانی به فاکتور رسمی نیاز دارم. چه اطلاعاتی باید ارسال کنم؟",
  "سلام، سفارشم قرار بود دیروز برسد ولی هنوز تحویل نشده. امکان پیگیری وجود دارد؟",
  "سلام، محصول دریافتی با تصویر صفحه تفاوت دارد. شرایط مرجوعی را توضیح می‌دهید؟",
  "سلام، لطفاً قبل از ارسال برای هماهنگی زمان تحویل با من تماس بگیرید.",
]

const CONTACT_REPLIES = [
  "سلام، سفارش شما بررسی شد و برای ارسال به انبار ارجاع داده شد. کد رهگیری تا پایان امروز برایتان پیامک می‌شود.",
  "سلام، پاسخ سؤال شما در بخش پرسش و پاسخ همان محصول ثبت شد. اگر ابهام دیگری بود در خدمت هستیم.",
  "سلام، آدرس سفارش اصلاح شد و بسته به آدرس جدید ارسال خواهد شد.",
  "سلام، تراکنش شما بررسی شد. مبلغ رزرو شده ظرف ۷۲ ساعت به حساب شما بازمی‌گردد.",
  "سلام، برای فاکتور رسمی لطفاً نام شرکت، کد اقتصادی و آدرس را ارسال کنید تا فاکتور صادر شود.",
  "سلام، پیک امروز مراجعه می‌کند. شماره تماس شما به پیک ارسال شد.",
  "سلام، درخواست مرجوعی ثبت شد. بسته‌بندی محصول را تا تماس کارشناس نگه دارید.",
  "سلام، زمان تحویل هماهنگ شد و در بازه انتخابی شما انجام می‌شود.",
]

const CUSTOMER_NOTES = [
  "مشتری ترجیح می‌دهد سفارش‌ها بعدازظهر تحویل شود.",
  "تماس تلفنی قبل از ارسال انجام شد و مشتری تأیید کرد.",
  "برای خریدهای بعدی درخواست کد تخفیف داشت.",
  "مشتری از پاسخ سریع پشتیبانی رضایت داشت.",
  "مشتری درخواست بسته‌بندی هدیه دارد.",
]

const ORDER_NOTES: Record<string, string> = {
  paid: "پرداخت آنلاین با موفقیت تأیید شد",
  processing: "سفارش تأیید و برای آماده‌سازی ارسال شد",
  shipped: "سفارش تحویل پیک شد",
  delivered: "سفارش با موفقیت تحویل مشتری شد",
  canceled: "سفارش به درخواست مشتری لغو شد",
}

/* -------------------------------------------------------------------------- */
/*  Reset (demo data only)                                                    */
/* -------------------------------------------------------------------------- */

export interface ResetReport {
  customers: number
  orders: number
  reviews: number
  questions: number
  notifications: number
  tasks: number
  inventoryRows: number
  supportMessages: number
}

/**
 * Removes every row that was produced by the simulated store activity.
 * Selection is limited to the `@test.local` customer namespace, demo order
 * records and the `demo:` / `DEMO-` markers written by this seed, so real
 * customer, order and catalog data can never be touched. Runs as one
 * transaction and is safe to call when nothing was seeded yet.
 */
export async function resetDemoActivity(): Promise<ResetReport> {
  return db.transaction((tx) => {
    const report: ResetReport = {
      customers: 0,
      orders: 0,
      reviews: 0,
      questions: 0,
      notifications: 0,
      tasks: 0,
      inventoryRows: 0,
      supportMessages: 0,
    }

    const demoUsers = tx
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `%${DEMO_EMAIL_DOMAIN}`))
      .all()
    const userIds = demoUsers.map((row) => row.id)

    const demoOrders = userIds.length
      ? tx
          .select({ id: orders.id })
          .from(orders)
          .where(inArray(orders.userId, userIds))
          .all()
      : []
    const orderIds = demoOrders.map((row) => row.id)

    const demoQuestions = userIds.length
      ? tx
          .select({ id: productQuestions.id })
          .from(productQuestions)
          .where(inArray(productQuestions.userId, userIds))
          .all()
      : []
    const questionIds = demoQuestions.map((row) => row.id)

    const demoReviews = userIds.length
      ? tx
          .select({ id: reviews.id, orderItemId: reviews.orderItemId })
          .from(reviews)
          .where(inArray(reviews.userId, userIds))
          .all()
      : []
    const reviewIds = demoReviews.map((row) => row.id)

    const demoPayments = orderIds.length
      ? tx
          .select({ id: payments.id })
          .from(payments)
          .where(inArray(payments.orderId, orderIds))
          .all()
      : []
    const paymentIds = demoPayments.map((row) => row.id)

    const demoFulfillments = orderIds.length
      ? tx
          .select({ id: fulfillments.id })
          .from(fulfillments)
          .where(inArray(fulfillments.orderId, orderIds))
          .all()
      : []
    const fulfillmentIds = demoFulfillments.map((row) => row.id)

    const demoTasks = tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(sql`${tasks.dedupeKey} like 'demo:%'`)
      .all()
    const taskIds = demoTasks.map((row) => row.id)

    const demoContacts = userIds.length
      ? tx
          .select({ id: contactMessages.id })
          .from(contactMessages)
          .where(inArray(contactMessages.userId, userIds))
          .all()
      : []
    const contactIds = demoContacts.map((row) => row.id)

    const demoCarts = userIds.length
      ? tx.select({ id: carts.id }).from(carts).where(inArray(carts.userId, userIds)).all()
      : []
    const cartIds = demoCarts.map((row) => row.id)

    const demoReceipts = tx
      .select({ id: inventoryReceipts.id })
      .from(inventoryReceipts)
      .where(
        sql`(${inventoryReceipts.reference} like 'DEMO-%' or ${inventoryReceipts.reference} like 'SEED-INIT-%')`
      )
      .all()
    const receiptIds = demoReceipts.map((row) => row.id)

    const demoCounts = tx
      .select({ id: inventoryCounts.id })
      .from(inventoryCounts)
      .where(sql`${inventoryCounts.note} = 'شمارش هفتگی' or ${inventoryCounts.note} like 'DEMO%'`)
      .all()
    const countIds = demoCounts.map((row) => row.id)

    if (reviewIds.length) {
      tx.delete(reviewHistory).where(inArray(reviewHistory.reviewId, reviewIds)).run()
      tx.delete(reviews).where(inArray(reviews.id, reviewIds)).run()
      report.reviews = reviewIds.length
    }

    if (questionIds.length) {
      tx.delete(productQuestionAnswers)
        .where(inArray(productQuestionAnswers.questionId, questionIds))
        .run()
      tx.delete(productQuestions).where(inArray(productQuestions.id, questionIds)).run()
      report.questions = questionIds.length
    }

    if (orderIds.length) {
      tx.delete(couponUsages).where(inArray(couponUsages.orderId, orderIds)).run()
    }
    if (userIds.length) {
      tx.delete(couponUsages).where(inArray(couponUsages.userId, userIds)).run()
    }

    if (paymentIds.length) {
      tx.delete(paymentEvents).where(inArray(paymentEvents.paymentId, paymentIds)).run()
      tx.delete(payments).where(inArray(payments.id, paymentIds)).run()
    }

    if (fulfillmentIds.length) {
      tx.delete(fulfillmentHistory)
        .where(inArray(fulfillmentHistory.fulfillmentId, fulfillmentIds))
        .run()
      tx.delete(fulfillments).where(inArray(fulfillments.id, fulfillmentIds)).run()
    }

    if (orderIds.length) {
      tx.delete(orderStatusHistory).where(inArray(orderStatusHistory.orderId, orderIds)).run()
      tx.delete(inventoryMovements)
        .where(
          and(
            eq(inventoryMovements.sourceType, "order"),
            inArray(inventoryMovements.sourceId, orderIds)
          )
        )
        .run()
      tx.delete(orderItems).where(inArray(orderItems.orderId, orderIds)).run()
      tx.delete(orders).where(inArray(orders.id, orderIds)).run()
      report.orders = orderIds.length
    }

    if (receiptIds.length) {
      tx.delete(inventoryMovements)
        .where(
          and(
            eq(inventoryMovements.sourceType, "receiving"),
            inArray(inventoryMovements.sourceId, receiptIds)
          )
        )
        .run()
      tx.delete(inventoryReceipts).where(inArray(inventoryReceipts.id, receiptIds)).run()
      report.inventoryRows += receiptIds.length
    }

    if (countIds.length) {
      tx.delete(inventoryCountItems)
        .where(inArray(inventoryCountItems.countId, countIds))
        .run()
      tx.delete(inventoryCounts).where(inArray(inventoryCounts.id, countIds)).run()
      report.inventoryRows += countIds.length
    }

    if (taskIds.length) {
      tx.delete(taskHistory).where(inArray(taskHistory.taskId, taskIds)).run()
      tx.delete(tasks).where(inArray(tasks.id, taskIds)).run()
      report.tasks = taskIds.length
    }

    if (contactIds.length) {
      tx.delete(messageReplies)
        .where(inArray(messageReplies.messageId, contactIds))
        .run()
      tx.delete(contactMessages).where(inArray(contactMessages.id, contactIds)).run()
      report.supportMessages = contactIds.length
    }

    if (cartIds.length) {
      tx.delete(cartItems).where(inArray(cartItems.cartId, cartIds)).run()
      tx.delete(carts).where(inArray(carts.id, cartIds)).run()
    }

    if (userIds.length) {
      const read = tx
        .select({ total: sql<number>`count(*)` })
        .from(notifications)
        .where(inArray(notifications.userId, userIds))
        .get()
      report.notifications = read?.total ?? 0

      tx.delete(wishlist).where(inArray(wishlist.userId, userIds)).run()
      tx.delete(notifications).where(inArray(notifications.userId, userIds)).run()
      tx.delete(walletTransactions)
        .where(inArray(walletTransactions.userId, userIds))
        .run()
      tx.delete(customerNotes).where(inArray(customerNotes.userId, userIds)).run()
      tx.delete(addresses).where(inArray(addresses.userId, userIds)).run()
      tx.delete(sessions).where(inArray(sessions.userId, userIds)).run()
      tx.delete(userRoles).where(inArray(userRoles.userId, userIds)).run()
      tx.delete(staffProfiles).where(inArray(staffProfiles.userId, userIds)).run()

      tx.delete(users).where(inArray(users.id, userIds)).run()
      report.customers = userIds.length
    }

    tx.delete(notifications)
      .where(sql`${notifications.dedupeKey} like 'demo:%'`)
      .run()

    tx.delete(adminLogs)
      .where(sql`${adminLogs.metadata} like '%${sql.raw(DEMO_USER_TAG)}%'`)
      .run()

    tx.delete(storeSettings).where(eq(storeSettings.key, SEED_MARKER)).run()

    // Coupon counters are derived from the usage rows we just deleted.
    const couponRows = tx.select({ id: coupons.id }).from(coupons).all()
    for (const coupon of couponRows) {
      const used = tx
        .select({ total: sql<number>`count(*)` })
        .from(couponUsages)
        .where(eq(couponUsages.couponId, coupon.id))
        .get()
      tx.update(coupons)
        .set({ usedCount: used?.total ?? 0, updatedAt: new Date() })
        .where(eq(coupons.id, coupon.id))
        .run()
    }

    return report
  })
}

/* -------------------------------------------------------------------------- */
/*  Seed                                                                      */
/* -------------------------------------------------------------------------- */

export interface ActivityReport {
  skipped: boolean
  customers: number
  staff: number
  orders: number
  deliveredOrders: number
  orderItems: number
  payments: number
  fulfillments: number
  inventoryReceipts: number
  inventoryMovements: number
  reviews: number
  approvedReviews: number
  questions: number
  answers: number
  notifications: number
  adminNotifications: number
  tasks: number
  auditLogs: number
  couponUsages: number
  supportMessages: number
  tables: string[]
}

function readMarker() {
  return db
    .select({ value: storeSettings.value })
    .from(storeSettings)
    .where(eq(storeSettings.key, SEED_MARKER))
    .get()
}

export async function seedActivity(options: { force?: boolean } = {}) {
  const existingMarker = readMarker()

  if (existingMarker && !options.force) {
    console.log(
      `ACTIVITY SEED SKIPPED: already seeded (${ACTIVITY_VERSION}); use --reset-activity to regenerate`
    )
    return { skipped: true } as ActivityReport
  }

  if (existingMarker || options.force) {
    await resetDemoActivity()
  } else {
    // Remove leftovers from earlier demo seeds (same @test.local namespace)
    // before writing a fresh, coherent week.
    await resetDemoActivity()
  }

  faker.seed(20261208)

  const report: ActivityReport = {
    skipped: false,
    customers: 0,
    staff: 0,
    orders: 0,
    deliveredOrders: 0,
    orderItems: 0,
    payments: 0,
    fulfillments: 0,
    inventoryReceipts: 0,
    inventoryMovements: 0,
    reviews: 0,
    approvedReviews: 0,
    questions: 0,
    answers: 0,
    notifications: 0,
    adminNotifications: 0,
    tasks: 0,
    auditLogs: 0,
    couponUsages: 0,
    supportMessages: 0,
    tables: [],
  }

  const usedTables = new Set<string>()
  const touch = (name: string) => usedTables.add(name)

  const admin = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "superadmin@nextcommerce.test"))
    .get()
  const staffByEmail = new Map(
    db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(like(users.email, "%@nextcommerce.test"))
      .all()
      .map((row) => [row.email, row.id])
  )

  const support = staffByEmail.get("support@nextcommerce.test")!
  const fulfillmentStaff = staffByEmail.get("fulfillment.staff@nextcommerce.test")!
  const courier = staffByEmail.get("courier@nextcommerce.test")!
  const inventoryManager = staffByEmail.get("inventory.manager@nextcommerce.test")!
  const contentManager = staffByEmail.get("content.manager@nextcommerce.test")!
  const financeManager = staffByEmail.get("finance.manager@nextcommerce.test")!

  if (!admin) throw new Error("Super admin account is missing; run the demo seed or create one")

  const roleRows = db.select({ id: roles.id, key: roles.key }).from(roles).all()
  const roleIdByKey = new Map(roleRows.map((row) => [row.key, row.id]))

  report.staff = staffByEmail.size

  const warehouse =
    db.select().from(warehouses).where(eq(warehouses.isDefault, true)).get() ??
    db.select().from(warehouses).all()[0]

  if (!warehouse) throw new Error("No warehouse found; run the catalog seed first")

  const productRows = db
    .select()
    .from(products)
    .where(and(eq(products.status, "active"), isNull(products.deletedAt)))
    .all()

  if (productRows.length === 0) throw new Error("No active products found; run npm run seed first")

  const productById = new Map(productRows.map((row) => [row.id, row]))
  const categoryOfProduct = new Map<number, string>()
  for (const row of db
    .select({ productId: productCategories.productId, slug: categories.slug })
    .from(productCategories)
    .innerJoin(categories, eq(categories.id, productCategories.categoryId))
    .all()) {
    if (!categoryOfProduct.has(row.productId)) categoryOfProduct.set(row.productId, row.slug)
  }

  const passwordHash = await hashPassword("123456")

  /* ------------------------------ customers ------------------------------ */

  const customerRows = db
    .insert(users)
    .values(
      CUSTOMER_NAMES.slice(0, DEMO_CUSTOMER_COUNT).map((name, index) => ({
        name,
        email: `demo.customer${String(index + 1).padStart(2, "0")}${DEMO_EMAIL_DOMAIN}`,
        passwordHash,
        role: "user" as const,
        isActive: true,
        wallet: 0,
        phone: `0912${String(1000000 + index * 731).slice(-7)}`,
        createdAt: plus(START, -24, index * 3),
      }))
    )
    .returning({ id: users.id, name: users.name, email: users.email })
    .all()
  touch("users")
  report.customers = customerRows.length

  const addressRows: (typeof addresses.$inferInsert)[] = []
  customerRows.forEach((customer, index) => {
    const count = index % 3 === 0 ? 2 : 1
    for (let i = 0; i < count; i++) {
      addressRows.push({
        userId: customer.id,
        city: CITIES[(index + i) % CITIES.length],
        street: STREETS[(index * 2 + i) % STREETS.length],
        postalCode: `1${String(100000000 + index * 137 + i * 11).slice(0, 9)}`,
        isDefault: i === 0,
      })
    }
  })
  const addressList = db.insert(addresses).values(addressRows).returning().all()
  touch("addresses")

  const addressesByUser = new Map<number, typeof addressList>()
  for (const address of addressList) {
    const list = addressesByUser.get(address.userId) ?? []
    list.push(address)
    addressesByUser.set(address.userId, list)
  }

  /* --------------------------- initial inventory -------------------------- */

  const stockNow = new Map<number, number>()
  const receiptRows: (typeof inventoryReceipts.$inferInsert)[] = []

  for (const product of productRows) {
    const baseline = Math.max(product.stock, 6)
    stockNow.set(product.id, baseline)
    receiptRows.push({
      warehouseId: warehouse.id,
      productId: product.id,
      variantId: null,
      quantity: baseline,
      status: "confirmed",
      reference: `DEMO-INIT-${product.id}`,
      note: "موجودی اولیه انبار",
      createdBy: admin.id,
      confirmedBy: inventoryManager,
      createdAt: at(0, 7, 10),
      confirmedAt: at(0, 7, 40),
    })
  }

  const insertedReceipts = db.insert(inventoryReceipts).values(receiptRows).returning().all()
  touch("inventory_receipts")
  report.inventoryReceipts = insertedReceipts.length

  db.insert(inventoryMovements)
    .values(
      insertedReceipts.map((receipt) => ({
        warehouseId: warehouse.id,
        productId: receipt.productId,
        variantId: null,
        beforeStock: 0,
        afterStock: receipt.quantity,
        delta: receipt.quantity,
        reason: "initial_stock",
        sourceType: "receiving",
        sourceId: receipt.id,
        actorId: admin.id,
        createdAt: at(0, 7, 40),
      }))
    )
    .run()
  touch("inventory_movements")
  report.inventoryMovements += insertedReceipts.length
  const existingStock = db.select().from(warehouseStock).all()
  const stockKey = (warehouseId: number, productId: number) => `${warehouseId}:${productId}`
  const stockRowByKey = new Map(
    existingStock
      .filter((row) => row.variantId === null)
      .map((row) => [stockKey(row.warehouseId, row.productId), row])
  )

  for (const product of productRows) {
    const baseline = stockNow.get(product.id) ?? 0
    const existing = stockRowByKey.get(stockKey(warehouse.id, product.id))
    if (existing) {
      db.update(warehouseStock)
        .set({ stock: baseline, updatedAt: at(0, 7, 40) })
        .where(eq(warehouseStock.id, existing.id))
        .run()
    } else {
      db.insert(warehouseStock)
        .values({
          warehouseId: warehouse.id,
          productId: product.id,
          variantId: null,
          stock: baseline,
          updatedAt: at(0, 7, 40),
        })
        .run()
    }
  }
  touch("warehouse_stock")

  /* -------------------------------- orders -------------------------------- */

  const couponRows = db.select().from(coupons).all()
  const couponByCode = new Map(couponRows.map((row) => [row.code, row]))

  type OrderStatus = "pending" | "paid" | "processing" | "shipped" | "delivered" | "canceled"
  type PaymentMethod = "cod" | "online"

  const DAY_ORDERS = [16, 14, 18, 16, 14, 16, 12]
  const STATUS_PLAN: Record<number, OrderStatus[]> = {
    0: ["delivered", "delivered", "delivered", "delivered", "canceled", "delivered", "delivered", "delivered", "delivered", "canceled"],
    1: ["delivered", "delivered", "shipped", "delivered", "delivered", "canceled", "delivered", "shipped", "delivered", "delivered"],
    2: ["shipped", "delivered", "shipped", "processing", "shipped", "delivered", "shipped", "processing", "shipped", "shipped"],
    3: ["processing", "shipped", "processing", "processing", "shipped", "processing", "canceled", "processing", "shipped", "processing"],
    4: ["processing", "paid", "processing", "paid", "processing", "processing", "paid", "canceled", "processing", "paid"],
    5: ["paid", "pending", "paid", "processing", "paid", "pending", "paid", "paid", "processing", "paid"],
    6: ["pending", "paid", "pending", "paid", "canceled", "paid", "pending", "paid", "pending", "paid"],
  }

  const deliveredItems: {
    itemId: number
    productId: number
    customerId: number
    deliveredAt: Date
  }[] = []

  type OrderOutcome = {
    id: number
    status: string
    createdAt: Date
    deliveredAt: Date | null
    paymentMethod: string
    total: number
    userId: number
  }
  const outcomes: OrderOutcome[] = []

  const orderPlan: { day: number; status: OrderStatus; paymentMethod: PaymentMethod; createdAt: Date }[] = []
  for (let day = 0; day < 7; day++) {
    const plan = STATUS_PLAN[day]
    for (let i = 0; i < DAY_ORDERS[day]; i++) {
      const status = plan[i % plan.length]
      const paymentMethod: PaymentMethod = i % 5 === 0 || i % 5 === 3 ? "cod" : "online"
      orderPlan.push({ day, status: paymentMethod === "cod" ? (status === "paid" ? "processing" : status) : status, paymentMethod, createdAt: new Date(0) })
    }
  }

  for (const plan of orderPlan) {
    plan.createdAt = clamp(at(plan.day, faker.number.int({ min: 9, max: 20 }), faker.number.int({ min: 0, max: 59 })))
  }
  orderPlan.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

  for (const plan of orderPlan) {
    const customer = faker.helpers.arrayElement(customerRows)
    const customerAddresses = addressesByUser.get(customer.id)!
    const address = faker.helpers.arrayElement(customerAddresses)
    const createdAt = plan.createdAt

    const chosen: { product: (typeof productRows)[number]; quantity: number }[] = []
    const usedIds = new Set<number>()
    const itemTarget = faker.number.int({ min: 2, max: 4 })

    for (let attempt = 0; attempt < 12 && chosen.length < itemTarget; attempt++) {
      const product = faker.helpers.arrayElement(productRows)
      if (usedIds.has(product.id)) continue
      const available = stockNow.get(product.id) ?? 0
      const quantity = product.price < 3000000 ? faker.number.int({ min: 1, max: 2 }) : 1
      if (available < quantity) continue
      usedIds.add(product.id)
      chosen.push({ product, quantity })
    }

    if (chosen.length === 0) continue

    const priced = chosen.map((entry) => {
      const unit = roundThousand((entry.product.price * (100 - entry.product.discount)) / 100)
      return { ...entry, unit, line: unit * entry.quantity }
    })
    const subtotal = priced.reduce((sum, entry) => sum + entry.line, 0)

    let coupon: (typeof couponRows)[number] | null = null
    if (plan.day >= 1 && faker.datatype.boolean(0.22)) {
      const candidates = couponRows.filter((row) => {
        if (!row.isActive) return false
        if (row.code === "EXPIRED") return false
        if (row.code === "FLASH5" && plan.day < 4) return false
        return subtotal >= row.minOrderAmount
      })
      if (candidates.length) coupon = faker.helpers.arrayElement(candidates)
    }

    const discountTotal = coupon ? roundThousand((subtotal * coupon.percent) / 100) : 0
    const total = subtotal - discountTotal

    const paidAt = plus(createdAt, 0, faker.number.int({ min: 3, max: 25 }))
    const processingAt = clamp(plus(paidAt, faker.number.int({ min: 1, max: 7 })))
    const shippedAt = clamp(plus(processingAt, faker.number.int({ min: 6, max: 20 })))
    const deliveredAt = clamp(plus(shippedAt, faker.number.int({ min: 8, max: 30 })))

    const isOnline = plan.paymentMethod === "online"
    const sequence = isOnline
      ? ["pending", "paid", "processing", "shipped", "delivered"]
      : ["pending", "processing", "shipped", "delivered"]
    const targetIndex = plan.status === "canceled" ? -1 : sequence.indexOf(plan.status)
    const steps = targetIndex >= 0 ? sequence.slice(0, targetIndex + 1) : ["pending"]

    const stockReserved = ["paid", "processing", "shipped"].includes(plan.status)

    db.transaction((tx) => {
      const order = tx
        .insert(orders)
        .values({
          userId: customer.id,
          addressId: address.id,
          total,
          subtotal,
          discountTotal,
          status: plan.status,
          paymentMethod: plan.paymentMethod,
          stockReserved,
          shippingCity: address.city,
          shippingStreet: address.street,
          shippingPostalCode: address.postalCode,
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          createdAt,
        })
        .returning({ id: orders.id })
        .get()!

      const items = priced.map((entry) => ({
        orderId: order.id,
        productId: entry.product.id,
        quantity: entry.quantity,
        price: entry.unit,
      }))
      const insertedItems = tx.insert(orderItems).values(items).returning({ id: orderItems.id }).all()

      const history: (typeof orderStatusHistory.$inferInsert)[] = [
        {
          orderId: order.id,
          fromStatus: null,
          toStatus: "pending",
          eventType: "status_change",
          changedBy: null,
          note: "سفارش ثبت شد",
          createdAt,
        },
      ]
      let stepTime = createdAt
      for (let i = 1; i < steps.length; i++) {
        stepTime =
          steps[i] === "paid"
            ? paidAt
            : steps[i] === "processing"
              ? processingAt
              : steps[i] === "shipped"
                ? shippedAt
                : deliveredAt
        history.push({
          orderId: order.id,
          fromStatus: steps[i - 1],
          toStatus: steps[i],
          eventType: "status_change",
          changedBy: steps[i] === "shipped" ? fulfillmentStaff : admin.id,
          note: ORDER_NOTES[steps[i]] ?? "تغییر وضعیت سفارش",
          createdAt: stepTime,
        })
      }
      if (plan.status === "canceled") {
        stepTime = plus(createdAt, 1, faker.number.int({ min: 10, max: 50 }))
        history.push({
          orderId: order.id,
          fromStatus: "pending",
          toStatus: "canceled",
          eventType: "status_change",
          changedBy: support,
          note: ORDER_NOTES.canceled,
          createdAt: stepTime,
        })
      }
      tx.insert(orderStatusHistory).values(history).run()

      const paymentStatus =
        plan.paymentMethod === "cod"
          ? plan.status === "delivered"
            ? "success"
            : plan.status === "canceled"
              ? "canceled"
              : "pending"
          : plan.status === "pending"
            ? "pending"
            : plan.status === "canceled"
              ? "canceled"
              : "success"

      const payment = tx
        .insert(payments)
        .values({
          orderId: order.id,
          amount: total,
          gateway: isOnline ? "zarinpal" : "cod",
          status: paymentStatus,
          authority: isOnline ? faker.string.uuid() : null,
          transactionId: paymentStatus === "success" && isOnline ? faker.string.uuid() : null,
          verifiedAt: paymentStatus === "success" && isOnline ? paidAt : null,
          collectedAt: paymentStatus === "success" && !isOnline ? deliveredAt : null,
          collectedBy: paymentStatus === "success" && !isOnline ? courier : null,
          createdAt,
        })
        .returning({ id: payments.id })
        .get()!

      const events: (typeof paymentEvents.$inferInsert)[] = [
        { paymentId: payment.id, type: "CREATED", message: "درخواست پرداخت ایجاد شد", createdAt },
      ]
      if (paymentStatus === "success") {
        events.push({
          paymentId: payment.id,
          type: isOnline ? "VERIFIED" : "COD_COLLECTED",
          message: isOnline ? "پرداخت با موفقیت تأیید شد" : "وجه سفارش هنگام تحویل دریافت شد",
          createdAt: isOnline ? paidAt : deliveredAt ?? createdAt,
        })
      }
      if (paymentStatus === "canceled") {
        events.push({
          paymentId: payment.id,
          type: isOnline ? "CANCELED" : "CANCELED",
          message: "سفارش لغو شد و پرداخت بسته شد",
          createdAt: stepTime,
        })
      }
      tx.insert(paymentEvents).values(events).run()

      if (["processing", "shipped", "delivered"].includes(plan.status)) {
        const fulfillmentStatus =
          plan.status === "processing"
            ? "picking"
            : plan.status === "shipped"
              ? "out_for_delivery"
              : "delivered"
        const fulfillment = tx
          .insert(fulfillments)
          .values({
            orderId: order.id,
            warehouseId: warehouse.id,
            status: fulfillmentStatus,
            assignedUserId: fulfillmentStaff,
            courierId: plan.status === "processing" ? null : courier,
            trackingCode: plan.status === "processing" ? null : `TRK-${faker.string.alphanumeric(9).toUpperCase()}`,
            createdBy: admin.id,
            createdAt: plus(processingAt, -2),
            updatedAt: clamp(plan.status === "delivered" ? deliveredAt : plus(processingAt, 5)),
            assignedAt: plus(processingAt, -1),
            pickingStartedAt: processingAt,
            pickedAt: plus(processingAt, 2),
            packedAt: plus(processingAt, 3),
            readyAt: plus(processingAt, 4),
            courierAssignedAt: plan.status === "processing" ? null : shippedAt,
            pickedUpAt: plan.status === "processing" ? null : shippedAt,
            deliveredAt: plan.status === "delivered" ? deliveredAt : null,
          })
          .returning({ id: fulfillments.id })
          .get()!

        const events: (typeof fulfillmentHistory.$inferInsert)[] = [
          {
            fulfillmentId: fulfillment.id,
            eventType: "created",
            fromStatus: null,
            toStatus: "pending_review",
            actorId: admin.id,
            note: "درخواست آماده‌سازی سفارش ثبت شد",
            createdAt: plus(processingAt, -2),
          },
          {
            fulfillmentId: fulfillment.id,
            eventType: "assigned",
            fromStatus: "pending_review",
            toStatus: "assigned",
            actorId: admin.id,
            note: "کارمند آماده‌سازی مسئول شد",
            createdAt: plus(processingAt, -1),
          },
          {
            fulfillmentId: fulfillment.id,
            eventType: "status_change",
            fromStatus: "assigned",
            toStatus: "picking",
            actorId: fulfillmentStaff,
            note: "برداشت کالا از انبار",
            createdAt: processingAt,
          },
        ]
        if (plan.status !== "processing") {
          events.push({
            fulfillmentId: fulfillment.id,
            eventType: "status_change",
            fromStatus: "picking",
            toStatus: "out_for_delivery",
            actorId: fulfillmentStaff,
            note: "بسته تحویل پیک شد",
            createdAt: shippedAt,
          })
        }
        if (plan.status === "delivered") {
          events.push({
            fulfillmentId: fulfillment.id,
            eventType: "status_change",
            fromStatus: "out_for_delivery",
            toStatus: "delivered",
            actorId: courier,
            note: "تحویل به مشتری و دریافت امضا",
            createdAt: deliveredAt,
          })
        }
        tx.insert(fulfillmentHistory).values(events).run()
      }

      if (plan.status !== "canceled") {
        for (const entry of priced) {
          const before = stockNow.get(entry.product.id) ?? 0
          const after = Math.max(0, before - entry.quantity)
          stockNow.set(entry.product.id, after)
          tx.insert(inventoryMovements)
            .values({
              warehouseId: warehouse.id,
              productId: entry.product.id,
              variantId: null,
              beforeStock: before,
              afterStock: after,
              delta: -entry.quantity,
              reason: "order_purchase",
              sourceType: "order",
              sourceId: order.id,
              actorId: null,
              createdAt,
            })
            .run()
        }
      }

      if (coupon) {
        tx.insert(couponUsages)
          .values({
            userId: customer.id,
            couponId: coupon.id,
            orderId: order.id,
            discountAmount: discountTotal,
            usedAt: createdAt,
          })
          .run()
      }

      const notify = (status: string, when: Date, title: string, body: string) => {
        tx.insert(notifications)
          .values({
            userId: customer.id,
            audience: "customer",
            type: `order.${status}`,
            title,
            body,
            priority: "normal",
            entityType: "order",
            entityId: order.id,
            href: `/orders/${order.id}`,
            dedupeKey: `demo:order:${order.id}:${status}`,
            createdAt: when,
          })
          .onConflictDoNothing()
          .run()
      }

      notify("pending", createdAt, "سفارش شما ثبت شد", `سفارش شماره ${order.id} با موفقیت ثبت شد و در انتظار پرداخت است.`)
      if (steps.includes("paid")) {
        notify("paid", paidAt, "پرداخت سفارش تأیید شد", `مبلغ سفارش شماره ${order.id} با موفقیت پرداخت شد.`)
      }
      if (steps.includes("processing")) {
        notify("processing", processingAt, "سفارش در حال آماده‌سازی است", `سفارش شماره ${order.id} برای آماده‌سازی به انبار ارسال شد.`)
      }
      if (steps.includes("shipped")) {
        notify("shipped", shippedAt, "سفارش شما ارسال شد", `سفارش شماره ${order.id} تحویل پیک شد و در مسیر است.`)
      }
      if (steps.includes("delivered")) {
        notify("delivered", deliveredAt, "سفارش شما تحویل شد", `سفارش شماره ${order.id} تحویل شد. از خرید شما سپاسگزاریم.`)
      }
      if (plan.status === "canceled") {
        notify("canceled", stepTime, "سفارش شما لغو شد", `سفارش شماره ${order.id} لغو شد. در صورت پرداخت، مبلغ بازگردانده می‌شود.`)
      }

      if (plan.status === "delivered") {
        insertedItems.forEach((item, index) => {
          deliveredItems.push({
            itemId: item.id,
            productId: items[index].productId,
            customerId: customer.id,
            deliveredAt,
          })
        })
      }

      outcomes.push({
        id: order.id,
        status: plan.status,
        createdAt,
        deliveredAt: plan.status === "delivered" ? deliveredAt : null,
        paymentMethod: plan.paymentMethod,
        total,
        userId: customer.id,
      })
    })

    report.orders += 1
    report.orderItems += priced.length
    report.payments += 1
    if (plan.status === "delivered") report.deliveredOrders += 1
    if (["processing", "shipped", "delivered"].includes(plan.status)) report.fulfillments += 1
    if (coupon) report.couponUsages += 1
  }

  touch("orders")
  touch("order_items")
  touch("order_status_history")
  touch("payments")
  touch("payment_events")
  touch("fulfillments")
  touch("fulfillment_history")
  touch("coupon_usages")

  report.inventoryMovements = db
    .select({ total: sql<number>`count(*)` })
    .from(inventoryMovements)
    .get()?.total ?? 0

  /* ------------------------------- restock -------------------------------- */

  const sold = new Map<number, number>()
  for (const [productId, stock] of stockNow) {
    const baseline = Math.max(productById.get(productId)?.stock ?? 0, 6)
    sold.set(productId, baseline - stock)
  }
  const restockTargets = productRows
    .filter((product) => (stockNow.get(product.id) ?? 0) <= 6)
    .slice(0, 10)

  const restockRows: (typeof inventoryReceipts.$inferInsert)[] = restockTargets.map((product, index) => ({
    warehouseId: warehouse.id,
    productId: product.id,
    variantId: null,
    quantity: 12 + (index % 4) * 3,
    status: "confirmed",
    reference: `DEMO-RESTOCK-${product.id}`,
    note: "تأمین مجدد موجودی",
    createdBy: inventoryManager,
    confirmedBy: inventoryManager,
    createdAt: clamp(at(6, 20, 30)),
    confirmedAt: clamp(at(6, 20, 45)),
  }))

  if (restockRows.length) {
    const inserted = db.insert(inventoryReceipts).values(restockRows).returning().all()
    touch("inventory_receipts")
    for (const receipt of inserted) {
      const before = stockNow.get(receipt.productId) ?? 0
      const after = before + receipt.quantity
      stockNow.set(receipt.productId, after)
      db.insert(inventoryMovements)
        .values({
          warehouseId: warehouse.id,
          productId: receipt.productId,
          variantId: null,
          beforeStock: before,
          afterStock: after,
          delta: receipt.quantity,
          reason: "purchase_receipt",
          sourceType: "receiving",
          sourceId: receipt.id,
          actorId: inventoryManager,
          createdAt: clamp(receipt.confirmedAt ?? at(6, 20, 45)),
        })
        .run()
      report.inventoryMovements += 1
    }
  }

  /* --------------------------- final stock state -------------------------- */

  const finalWarehouseRows = db.select().from(warehouseStock).all()
  const finalWarehouseByKey = new Map(
    finalWarehouseRows
      .filter((row) => row.variantId === null)
      .map((row) => [stockKey(row.warehouseId, row.productId), row])
  )

  for (const product of productRows) {
    const finalStock = stockNow.get(product.id) ?? 0
    db.update(products)
      .set({ stock: finalStock, updatedAt: at(6, 20) })
      .where(eq(products.id, product.id))
      .run()
    const row = finalWarehouseByKey.get(stockKey(warehouse.id, product.id))
    if (row) {
      db.update(warehouseStock)
        .set({ stock: finalStock, updatedAt: at(6, 20) })
        .where(eq(warehouseStock.id, row.id))
        .run()
    } else {
      db.insert(warehouseStock)
        .values({
          warehouseId: warehouse.id,
          productId: product.id,
          variantId: null,
          stock: finalStock,
          updatedAt: at(6, 20),
        })
        .run()
    }
  }

  /* -------------------------------- reviews ------------------------------- */

  const reviewPairs = new Set<string>()
  const reviewRows: (typeof reviews.$inferInsert)[] = []
  const reviewMeta: { productId: number; status: string }[] = []
  const existingReviews = db.select({ userId: reviews.userId, productId: reviews.productId }).from(reviews).all()
  for (const row of existingReviews) reviewPairs.add(`${row.userId}-${row.productId}`)

  for (const entry of deliveredItems) {
    if (!faker.datatype.boolean(0.95)) continue
    const key = `${entry.customerId}-${entry.productId}`
    if (reviewPairs.has(key)) continue
    reviewPairs.add(key)

    const rating = faker.helpers.weightedArrayElement([
      { value: 5, weight: 48 },
      { value: 4, weight: 30 },
      { value: 3, weight: 13 },
      { value: 2, weight: 6 },
      { value: 1, weight: 3 },
    ])

    const createdAt = clamp(plus(entry.deliveredAt, faker.number.int({ min: 20, max: 72 })))
    const status = faker.helpers.weightedArrayElement([
      { value: "approved", weight: 84 },
      { value: "pending", weight: 11 },
      { value: "rejected", weight: 5 },
    ])
    const moderated = status !== "pending"

    reviewRows.push({
      userId: entry.customerId,
      productId: entry.productId,
      orderItemId: entry.itemId,
      rating,
      comment: commentFor(rating),
      status: status as "approved" | "pending" | "rejected",
      moderatedBy: moderated ? support : null,
      moderatedAt: moderated ? clamp(plus(createdAt, faker.number.int({ min: 2, max: 20 }))) : null,
      moderationNote:
        status === "rejected" ? "متن نظر با قوانین انتشار مطابقت ندارد." : moderated ? "بررسی و تأیید شد." : null,
      createdAt,
      updatedAt: moderated ? clamp(plus(createdAt, 3)) : createdAt,
    })
    reviewMeta.push({ productId: entry.productId, status })
  }

  if (reviewRows.length) {
    const inserted = db.insert(reviews).values(reviewRows).returning({ id: reviews.id }).all()
    touch("reviews")
    report.reviews = inserted.length
    report.approvedReviews = reviewMeta.filter((row) => row.status === "approved").length

    const histories = inserted.flatMap((review, index) => {
      const source = reviewRows[index]
      const rows: (typeof reviewHistory.$inferInsert)[] = [
        {
          reviewId: review.id,
          userId: source.userId,
          productId: source.productId,
          rating: source.rating,
          comment: source.comment ?? null,
          status: "pending",
          changeType: "created",
          changedBy: source.userId,
          createdAt: source.createdAt ?? new Date(),
        },
      ]
      if (source.status !== "pending") {
        rows.push({
          reviewId: review.id,
          userId: source.userId,
          productId: source.productId,
          rating: source.rating,
          comment: source.comment ?? null,
          status: source.status as "approved" | "rejected",
          changeType: "moderated",
          changedBy: support,
          createdAt: source.moderatedAt ?? new Date(),
        })
      }
      return rows
    })
    db.insert(reviewHistory).values(histories).run()
    touch("review_history")

    const reviewLogs = inserted
      .map((review, index) => {
        const source = reviewRows[index]
        if (source.status === "pending") return null
        return {
          adminId: support,
          action: `REVIEW_${String(source.status).toUpperCase()}`,
          entity: "review",
          entityId: review.id,
          description:
            source.status === "approved"
              ? `نظر #${review.id} تأیید شد.`
              : `نظر #${review.id} رد شد.`,
          metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
          createdAt: source.moderatedAt ?? new Date(),
        }
      })
      .filter(Boolean) as (typeof adminLogs.$inferInsert)[]
    if (reviewLogs.length) {
      db.insert(adminLogs).values(reviewLogs).run()
      report.auditLogs += reviewLogs.length
    }
  }
  touch("reviews")

  /* -------------------------- rating aggregation -------------------------- */

  // Reset all active product ratings before recompute.
  db.update(products)
    .set({ rating: 0, ratingCount: 0, updatedAt: new Date() })
    .run()

  const reviewedProductIds = Array.from(new Set(reviewMeta.map((row) => row.productId)))
  for (const productId of reviewedProductIds) {
    db.transaction((tx) => {
      recalculateProductRatingTx(tx, productId)
    })
  }

  /* ------------------------------- questions ------------------------------ */

  const questionRows: (typeof productQuestions.$inferInsert)[] = []
  const questionState: { status: string; answer: string | null; askedAt: Date; answeredAt: Date | null; userId: number; productId: number }[] = []
  const questionCount = 24
  const usedQuestionKeys = new Set<string>()

  for (let i = 0; i < questionCount; i++) {
    const product = productRows[(i * 7 + 3) % productRows.length]
    const customer = customerRows[(i * 5 + 1) % customerRows.length]
    const key = `${customer.id}-${product.id}-${i}`
    if (usedQuestionKeys.has(key)) continue
    usedQuestionKeys.add(key)

    const askedAt = at(i % 6, 9 + (i % 8), (i * 13) % 60)
    const state = i % 8
    const status = state === 6 ? "pending" : state === 7 ? "closed" : "answered"
    const answer = status === "answered" || status === "closed" ? ANSWERS[i % ANSWERS.length] : null
    const answeredAt = answer ? clamp(plus(askedAt, faker.number.int({ min: 2, max: 26 }))) : null

    questionRows.push({
      productId: product.id,
      userId: customer.id,
      question: QUESTIONS[i % QUESTIONS.length],
      status,
      answer,
      answeredBy: answer ? (i % 3 === 0 ? contentManager : support) : null,
      answeredAt,
      createdAt: askedAt,
      updatedAt: answeredAt ?? askedAt,
    })
    questionState.push({
      status,
      answer,
      askedAt,
      answeredAt,
      userId: customer.id,
      productId: product.id,
    })
  }

  const insertedQuestions = db.insert(productQuestions).values(questionRows).returning({ id: productQuestions.id }).all()
  touch("product_questions")
  report.questions = insertedQuestions.length

  const answerRows: (typeof productQuestionAnswers.$inferInsert)[] = []
  const questionNotifications: (typeof notifications.$inferInsert)[] = []
  const questionLogs: (typeof adminLogs.$inferInsert)[] = []
  insertedQuestions.forEach((question, index) => {
    const state = questionState[index]
    if (!state.answer) return
    const answeredBy = index % 3 === 0 ? contentManager : support
    answerRows.push({
      questionId: question.id,
      answer: state.answer,
      answeredBy,
      createdAt: state.answeredAt ?? state.askedAt,
    })
    const product = productById.get(state.productId)
    questionNotifications.push({
      userId: state.userId,
      audience: "customer",
      type: "question.answered",
      title: "پرسش شما پاسخ داده شد",
      body: `پرسش شما درباره «${product?.name ?? "محصول"}» پاسخ داده شد.`,
      priority: "normal",
      entityType: "product",
      entityId: state.productId,
      href: `/products/${product?.slug ?? ""}`,
      dedupeKey: `demo:question:${question.id}:answered`,
      createdAt: state.answeredAt ?? state.askedAt,
    })
    questionLogs.push({
      adminId: answeredBy,
      action: "QUESTION_ANSWERED",
      entity: "question",
      entityId: question.id,
      description: `پرسش #${question.id} برای محصول #${state.productId} پاسخ داده شد.`,
      metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
      createdAt: state.answeredAt ?? state.askedAt,
    })
  })

  if (answerRows.length) {
    db.insert(productQuestionAnswers).values(answerRows).run()
    touch("product_question_answers")
    report.answers = answerRows.length
  }
  if (questionNotifications.length) {
    db.insert(notifications).values(questionNotifications).onConflictDoNothing().run()
  }
  if (questionLogs.length) {
    db.insert(adminLogs).values(questionLogs).run()
    report.auditLogs += questionLogs.length
  }

  /* -------------------------- support messages ---------------------------- */

  const contactRows: (typeof contactMessages.$inferInsert)[] = []
  for (let i = 0; i < 10; i++) {
    const customer = customerRows[(i * 3) % customerRows.length]
    const createdAt = at(i % 6, 10 + (i % 6), (i * 9) % 60)
    const status = i < 3 ? "closed" : i < 6 ? "replied" : i < 8 ? "open" : "new"
    contactRows.push({
      userId: customer.id,
      name: customer.name,
      email: customer.email,
      phone: `0912${String(2000000 + i * 971).slice(-7)}`,
      subject: CONTACT_SUBJECTS[i % CONTACT_SUBJECTS.length],
      message: CONTACT_BODIES[i % CONTACT_BODIES.length],
      status,
      assignedTo: status === "new" ? null : support,
      createdAt,
      updatedAt: plus(createdAt, 4),
    })
  }
  const insertedContacts = db.insert(contactMessages).values(contactRows).returning({ id: contactMessages.id }).all()
  touch("contact_messages")
  report.supportMessages = insertedContacts.length

  const replyRows: (typeof messageReplies.$inferInsert)[] = []
  insertedContacts.forEach((contact, index) => {
    if (index >= 6) return
    replyRows.push({
      messageId: contact.id,
      authorId: support,
      body: CONTACT_REPLIES[index % CONTACT_REPLIES.length],
      isStaff: true,
      createdAt: clamp(plus(contactRows[index].createdAt ?? new Date(), 3)),
    })
    if (index < 3) {
      replyRows.push({
        messageId: contact.id,
        authorId: contactRows[index].userId!,
        body: "ممنون از پیگیری‌تون، مشکل حل شد.",
        isStaff: false,
        createdAt: clamp(plus(contactRows[index].createdAt ?? new Date(), 6)),
      })
    }
  })
  if (replyRows.length) {
    db.insert(messageReplies).values(replyRows).run()
    touch("message_replies")
  }

  /* --------------------------------- tasks -------------------------------- */

  const taskRows: (typeof tasks.$inferInsert)[] = []
  const fulfillmentOrders = outcomes.filter((order) => ["processing", "shipped", "delivered"].includes(order.status))

  for (const order of fulfillmentOrders) {
    const completed = order.status === "shipped" || order.status === "delivered"
    taskRows.push({
      type: "order_fulfillment",
      title: `آماده‌سازی سفارش شماره ${order.id}`,
      description: "برداشت کالا، بسته‌بندی و تحویل به پیک",
      status: completed ? "completed" : "in_progress",
      priority: "high",
      assignedUserId: fulfillmentStaff,
      assignedRoleId: roleIdByKey.get("fulfillment_staff") ?? null,
      relatedType: "order",
      relatedId: order.id,
      dueDate: plus(order.createdAt, 24),
      dedupeKey: `demo:task:fulfillment:${order.id}`,
      createdBy: admin.id,
      completedAt: completed ? clamp(plus(order.createdAt, 20)) : null,
      completedBy: completed ? fulfillmentStaff : null,
      createdAt: plus(order.createdAt, 1),
      updatedAt: clamp(plus(order.createdAt, 20)),
    })
  }

  for (const order of outcomes.filter((row) => row.status === "delivered" && row.paymentMethod === "cod")) {
    taskRows.push({
      type: "cod_collection",
      title: `دریافت وجه سفارش ${order.id}`,
      description: "ثبت مبلغ پرداخت در محل هنگام تحویل",
      status: "completed",
      priority: "normal",
      assignedUserId: courier,
      assignedRoleId: roleIdByKey.get("courier") ?? null,
      relatedType: "order",
      relatedId: order.id,
      dueDate: clamp(plus(order.createdAt, 48)),
      dedupeKey: `demo:task:cod:${order.id}`,
      createdBy: admin.id,
      completedAt: order.deliveredAt,
      completedBy: courier,
      createdAt: plus(order.createdAt, 6),
      updatedAt: order.deliveredAt ?? new Date(),
    })
  }

  for (const product of productRows.filter((row) => (stockNow.get(row.id) ?? 0) <= 5)) {
    taskRows.push({
      type: "inventory_low_stock",
      title: `کمبود موجودی: ${product.name}`,
      description: "بررسی موجودی و ثبت سفارش تأمین",
      status: "pending",
      priority: "urgent",
      assignedUserId: inventoryManager,
      assignedRoleId: roleIdByKey.get("inventory_manager") ?? null,
      relatedType: "product",
      relatedId: product.id,
      dueDate: at(6, 18),
      dedupeKey: `demo:task:lowstock:${product.id}`,
      createdBy: admin.id,
      createdAt: at(6, 9),
      updatedAt: at(6, 9),
    })
  }

  insertedContacts.slice(6, 10).forEach((contact, index) => {
    taskRows.push({
      type: "support_case",
      title: `رسیدگی به پیام پشتیبانی #${contact.id}`,
      description: "پاسخ به پیام مشتری و پیگیری تا حل مشکل",
      status: index === 0 ? "in_progress" : "pending",
      priority: "normal",
      assignedUserId: support,
      assignedRoleId: roleIdByKey.get("customer_support") ?? null,
      relatedType: "contact_message",
      relatedId: contact.id,
      dueDate: at(6, 20),
      dedupeKey: `demo:task:support:${contact.id}`,
      createdBy: admin.id,
      createdAt: contactRows[6 + index].createdAt,
      updatedAt: contactRows[6 + index].createdAt,
    })
  })

  const insertedTasks = db.insert(tasks).values(taskRows).returning().all()
  touch("tasks")
  report.tasks = insertedTasks.length

  const taskHistoryRows: (typeof taskHistory.$inferInsert)[] = []
  for (const task of insertedTasks) {
    taskHistoryRows.push({
      taskId: task.id,
      eventType: "created",
      fromStatus: null,
      toStatus: "pending",
      toUserId: task.assignedUserId,
      toRoleId: task.assignedRoleId,
      actorId: task.createdBy,
      note: "وظیفه ایجاد شد",
      metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
      createdAt: task.createdAt,
    })
    if (task.status === "in_progress") {
      taskHistoryRows.push({
        taskId: task.id,
        eventType: "status_change",
        fromStatus: "pending",
        toStatus: "in_progress",
        actorId: task.assignedUserId,
        note: "کار روی وظیفه آغاز شد",
        metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
        createdAt: plus(task.createdAt, 2),
      })
    }
    if (task.status === "completed") {
      taskHistoryRows.push({
        taskId: task.id,
        eventType: "status_change",
        fromStatus: "in_progress",
        toStatus: "completed",
        actorId: task.completedBy ?? task.assignedUserId,
        note: "وظیفه تکمیل شد",
        metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
        createdAt: task.completedAt ?? plus(task.createdAt, 8),
      })
    }
  }
  db.insert(taskHistory).values(taskHistoryRows).run()
  touch("task_history")

  /* --------------------------- admin notifications ------------------------ */

  const adminNotifications: (typeof notifications.$inferInsert)[] = []
  const dailyOrders: { day: number; count: number; revenue: number }[] = []
  for (let day = 0; day < 7; day++) {
    const dayOutcomes = outcomes.filter((order) => order.createdAt.toDateString() === at(day, 0).toDateString())
    dailyOrders.push({
      day,
      count: dayOutcomes.length,
      revenue: dayOutcomes.reduce((sum, order) => sum + order.total, 0),
    })
  }
  for (const entry of dailyOrders) {
    if (!entry.count) continue
    adminNotifications.push({
      roleId: roleIdByKey.get("admin_manager") ?? null,
      audience: "admin",
      type: "orders.daily",
      title: "گزارش سفارش‌های روز",
      body: `${entry.count} سفارش با مجموع ${entry.revenue.toLocaleString("fa-IR")} تومان ثبت شد.`,
      priority: "normal",
      entityType: "report",
      href: "/admin/orders",
      dedupeKey: `demo:admin:orders:${entry.day}`,
      createdAt: clamp(at(entry.day, 23, 30)),
    })
  }
  adminNotifications.push({
    roleId: roleIdByKey.get("inventory_manager") ?? null,
    audience: "admin",
    type: "inventory.low_stock",
    title: "هشدار کمبود موجودی",
    body: `${productRows.filter((row) => (stockNow.get(row.id) ?? 0) <= 5).length} محصول به حد بحرانی موجودی رسیده‌اند.`,
    priority: "high",
    entityType: "report",
    href: "/admin/inventory",
    dedupeKey: "demo:admin:low-stock",
    createdAt: clamp(at(6, 10)),
  })
  adminNotifications.push({
    roleId: roleIdByKey.get("customer_support") ?? null,
    audience: "admin",
    type: "support.pending",
    title: "پیام‌های پشتیبانی در انتظار پاسخ",
    body: "چند پیام جدید از مشتریان ثبت شده که هنوز پاسخ داده نشده‌اند.",
    priority: "normal",
    entityType: "report",
    href: "/admin/messages",
    dedupeKey: "demo:admin:support",
    createdAt: clamp(at(6, 11)),
  })

  db.insert(notifications).values(adminNotifications).onConflictDoNothing().run()
  touch("notifications")
  report.adminNotifications = adminNotifications.length

  const customerNotificationCount = db
    .select({ total: sql<number>`count(*)` })
    .from(notifications)
    .where(sql`${notifications.dedupeKey} like 'demo:%'`)
    .get()
  report.notifications = customerNotificationCount?.total ?? 0

  /* ---------------------------- other activity ---------------------------- */

  const noteRows: (typeof customerNotes.$inferInsert)[] = []
  for (let i = 0; i < 8; i++) {
    noteRows.push({
      userId: customerRows[(i * 4) % customerRows.length].id,
      authorId: support,
      note: CUSTOMER_NOTES[i % CUSTOMER_NOTES.length],
      createdAt: at(i % 6, 12 + (i % 4)),
    })
  }
  db.insert(customerNotes).values(noteRows).run()
  touch("customer_notes")

  const walletRows: (typeof walletTransactions.$inferInsert)[] = []
  const cashbackCustomers = customerRows.slice(0, 6)
  cashbackCustomers.forEach((customer, index) => {
    const ordersOfCustomer = outcomes.filter(
      (order) => order.userId === customer.id && order.status === "delivered"
    )
    if (!ordersOfCustomer.length) return
    const source = ordersOfCustomer[0]
    const amount = Math.max(50000, roundThousand(source.total * 0.01))
    walletRows.push({
      userId: customer.id,
      amount,
      balanceAfter: amount,
      reason: "cashback",
      sourceType: "order",
      sourceId: source.id,
      actorId: financeManager,
      createdAt: clamp(plus(at(index % 5, 18), 2)),
    })
  })
  if (walletRows.length) {
    db.insert(walletTransactions).values(walletRows).run()
    for (const row of walletRows) {
      db.update(users)
        .set({ wallet: sql`wallet + ${row.amount ?? 0}` })
        .where(eq(users.id, row.userId))
        .run()
    }
    touch("wallet_transactions")
  }

  const wishlistRows: (typeof wishlist.$inferInsert)[] = []
  const wishSeen = new Set<string>()
  for (let i = 0; i < 14; i++) {
    const customer = customerRows[(i * 2) % customerRows.length]
    const product = productRows[(i * 9 + 5) % productRows.length]
    const key = `${customer.id}-${product.id}`
    if (wishSeen.has(key)) continue
    wishSeen.add(key)
    wishlistRows.push({ userId: customer.id, productId: product.id })
  }
  db.insert(wishlist).values(wishlistRows).onConflictDoNothing().run()
  touch("wishlist")

  const cartRows = customerRows.slice(0, 8).map((customer) => ({ userId: customer.id }))
  const insertedCarts = db.insert(carts).values(cartRows).returning({ id: carts.id }).all()
  touch("carts")
  const cartItemRows: (typeof cartItems.$inferInsert)[] = []
  insertedCarts.forEach((cart, index) => {
    const product = productRows[(index * 11 + 2) % productRows.length]
    cartItemRows.push({ cartId: cart.id, productId: product.id, quantity: 1 + (index % 2) })
  })
  db.insert(cartItems).values(cartItemRows).run()
  touch("cart_items")

  /* ------------------------------- inventory count ------------------------ */

  const countProducts = productRows.slice(0, 6)
  const count = db
    .insert(inventoryCounts)
    .values({
      warehouseId: warehouse.id,
      status: "confirmed",
      note: "شمارش دوره‌ای انبار",
      createdBy: inventoryManager,
      confirmedBy: inventoryManager,
      createdAt: clamp(at(6, 20, 50)),
      confirmedAt: clamp(at(6, 20, 55)),
    })
    .returning({ id: inventoryCounts.id })
    .get()!

  const countItems: (typeof inventoryCountItems.$inferInsert)[] = countProducts.map((product, index) => {
    const systemStock = stockNow.get(product.id) ?? 0
    const countedStock = index === 2 ? Math.max(0, systemStock - 1) : systemStock
    return {
      countId: count.id,
      productId: product.id,
      variantId: null,
      systemStock,
      countedStock,
      discrepancyReason: index === 2 ? "اختلاف در شمارش فیزیکی" : null,
      createdAt: clamp(at(6, 20, 52)),
    }
  })
  db.insert(inventoryCountItems).values(countItems).run()
  touch("inventory_counts")
  touch("inventory_count_items")

  const countLog: (typeof adminLogs.$inferInsert) = {
    adminId: inventoryManager,
    action: "INVENTORY_COUNT_CONFIRMED",
    entity: "inventory_count",
    entityId: count.id,
    description: "شمارش دوره‌ای انبار تأیید شد.",
    metadata: JSON.stringify({ seed: DEMO_USER_TAG }),
    createdAt: clamp(at(6, 20, 55)),
  }
  db.insert(adminLogs).values(countLog).run()
  report.auditLogs += 1

  /* -------------------------------- audit --------------------------------- */

  const orderAudit: (typeof adminLogs.$inferInsert)[] = []
  for (const order of outcomes) {
    if (order.status === "pending") continue
    orderAudit.push({
      adminId: admin.id,
      action: order.status === "canceled" ? "ORDER_CANCELED" : "ORDER_STATUS_CHANGED",
      entity: "order",
      entityId: order.id,
      description: `وضعیت سفارش #${order.id} به ${order.status} تغییر کرد.`,
      metadata: JSON.stringify({ seed: DEMO_USER_TAG, status: order.status }),
      createdAt: order.deliveredAt ?? plus(order.createdAt, 2),
    })
  }
  if (orderAudit.length) {
    db.insert(adminLogs).values(orderAudit).run()
    report.auditLogs += orderAudit.length
  }

  const receiptAudit: (typeof adminLogs.$inferInsert)[] = []
  if (receiptAudit.length) {
    db.insert(adminLogs).values(receiptAudit).run()
  }

  /* -------------------------------- marker -------------------------------- */

  db.insert(storeSettings)
    .values({
      key: SEED_MARKER,
      value: JSON.stringify({
        version: ACTIVITY_VERSION,
        seededAt: new Date().toISOString(),
        customers: report.customers,
        orders: report.orders,
      }),
      updatedBy: admin.id,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: JSON.stringify({ version: ACTIVITY_VERSION, seededAt: new Date().toISOString() }) },
    })
    .run()
  touch("store_settings")

  report.tables = Array.from(usedTables).sort()

  console.log(
    `ACTIVITY SEED COMPLETED: ${report.customers} customers, ${report.orders} orders, ` +
      `${report.reviews} reviews, ${report.questions} questions, ${report.tasks} tasks, ` +
      `${report.notifications} notifications`
  )

  return report
}
