import { eq } from "drizzle-orm"

import { db } from "@/db"
import {
  banners,
  coupons,
  roles,
  staffProfiles,
  userRoles,
  users,
  warehouses,
} from "@/db/schema"
import { hashPassword } from "@/app/feature/auth/password"
import { seedRbac } from "./rbac-seed"

const STAFF_DEFS = [
  { key: "admin_manager", name: "علی رضایی", email: "admin.manager@nextcommerce.test" },
  { key: "catalog_manager", name: "سارا محمدی", email: "catalog.manager@nextcommerce.test" },
  { key: "inventory_manager", name: "رضا کریمی", email: "inventory.manager@nextcommerce.test" },
  { key: "warehouse_staff", name: "حسین احمدی", email: "warehouse.staff@nextcommerce.test" },
  { key: "fulfillment_staff", name: "مریم نوری", email: "fulfillment.staff@nextcommerce.test" },
  { key: "courier", name: "امیر حسینی", email: "courier@nextcommerce.test" },
  { key: "finance_manager", name: "فاطمه قاسمی", email: "finance.manager@nextcommerce.test" },
  { key: "customer_support", name: "زهرا مرادی", email: "support@nextcommerce.test" },
  { key: "content_manager", name: "محمد صادقی", email: "content.manager@nextcommerce.test" },
  { key: "marketing_manager", name: "نگین کاظمی", email: "marketing.manager@nextcommerce.test" },
  { key: "analyst", name: "کاوه رستمی", email: "analyst@nextcommerce.test" },
  { key: "customer_support", name: "پریسا جعفری", email: "support.inactive@nextcommerce.test", inactive: true },
]

export async function seedFoundation() {
  console.log("FOUNDATION SEED STARTING")
  const passwordHash = await hashPassword("123456")

  const existingSuper = db.select().from(users).where(eq(users.email, "superadmin@nextcommerce.test")).get()
  let superAdminId: number
  if (!existingSuper) {
    const [u] = await db
      .insert(users)
      .values({
        name: "مدیر کل",
        email: "superadmin@nextcommerce.test",
        passwordHash,
        role: "super_admin",
        isActive: true,
        wallet: 0,
      })
      .returning({ id: users.id })
    superAdminId = u.id
  } else {
    superAdminId = existingSuper.id
    await db.update(users).set({ name: "مدیر کل", role: "super_admin", isActive: true }).where(eq(users.id, superAdminId))
  }

  const staffUsers: { id: number; roleKey: string; inactive: boolean }[] = []
  for (const def of STAFF_DEFS) {
    const existing = db.select().from(users).where(eq(users.email, def.email)).get()
    let id: number
    if (!existing) {
      const [u] = await db
        .insert(users)
        .values({
          name: def.name,
          email: def.email,
          passwordHash,
          role: "user",
          isActive: true,
          wallet: 0,
        })
        .returning({ id: users.id })
      id = u.id
    } else {
      id = existing.id
      await db.update(users).set({ name: def.name, isActive: true }).where(eq(users.id, id))
    }
    staffUsers.push({ id, roleKey: def.key, inactive: !!def.inactive })
  }

  await seedRbac()

  const roleRows = db.select().from(roles).all()
  const roleIdByKey = new Map(roleRows.map((r) => [r.key, r.id]))

  for (const s of staffUsers) {
    await db.insert(staffProfiles).values({ userId: s.id, isActive: !s.inactive, createdBy: superAdminId }).onConflictDoNothing()
    const roleId = roleIdByKey.get(s.roleKey)
    if (roleId) {
      await db
        .insert(userRoles)
        .values({ userId: s.id, roleId, isActive: !s.inactive, assignedBy: superAdminId })
        .onConflictDoNothing()
    }
  }
  await db.insert(staffProfiles).values({ userId: superAdminId, isActive: true, createdBy: superAdminId }).onConflictDoNothing()

  await db
    .insert(warehouses)
    .values([
      { name: "انبار مرکزی تهران", code: "WH-THR", city: "تهران", address: "خیابان ولیعصر، پلاک ۱۲۰", isActive: true, isDefault: true },
      { name: "انبار مشهد", code: "WH-MSH", city: "مشهد", address: "بلوار وکیل‌آباد، پلاک ۴۵", isActive: true, isDefault: false },
    ])
    .onConflictDoNothing()

  const now = new Date()
  await db
    .insert(coupons)
    .values([
      { code: "WELCOME10", description: "تخفیف خوش‌آمدگویی برای سفارش‌های جدید", percent: 10, minOrderAmount: 500000, maxUsage: 100, perUserLimit: 1, isActive: true, startsAt: now, expiresAt: new Date(now.getTime() + 10 * 86400000), createdBy: superAdminId },
      { code: "SAVE20", description: "بیست درصد تخفیف برای خریدهای بالای یک میلیون تومان", percent: 20, minOrderAmount: 1000000, maxUsage: 50, perUserLimit: 1, isActive: true, startsAt: new Date(now.getTime() + 86400000), expiresAt: new Date(now.getTime() + 8 * 86400000), createdBy: superAdminId },
      { code: "VIP15", description: "تخفیف ویژه مشتریان وفادار", percent: 15, minOrderAmount: 2000000, maxUsage: 20, perUserLimit: 2, isActive: true, startsAt: now, expiresAt: new Date(now.getTime() + 14 * 86400000), createdBy: superAdminId },
      { code: "FLASH5", description: "فروش ویژه کوتاه‌مدت", percent: 5, minOrderAmount: 0, maxUsage: 200, perUserLimit: 3, isActive: true, startsAt: new Date(now.getTime() + 5 * 86400000), expiresAt: new Date(now.getTime() + 7 * 86400000), createdBy: superAdminId },
      { code: "EXPIRED", description: "کد تخفیف منقضی‌شده", percent: 50, minOrderAmount: 0, maxUsage: 10, perUserLimit: 1, isActive: false, startsAt: new Date(now.getTime() - 10 * 86400000), expiresAt: new Date(now.getTime() - 86400000), createdBy: superAdminId },
    ])
    .onConflictDoNothing()

  await db
    .insert(banners)
    .values([
      { title: "فروش ویژه", subtitle: "تا ۵۰٪ تخفیف", placement: "hero", sortOrder: 1, isActive: true, startsAt: now, endsAt: new Date(now.getTime() + 7 * 86400000), createdBy: superAdminId },
      { title: "ارسال رایگان", subtitle: "برای سفارش‌های بالای ۲,۰۰۰,۰۰۰ تومان", placement: "promotional", sortOrder: 2, isActive: true, startsAt: now, createdBy: superAdminId },
      { title: "محصولات جدید", subtitle: "آخرین محصولات اضافه‌شده", placement: "promotional", sortOrder: 3, isActive: true, startsAt: new Date(now.getTime() + 3 * 86400000), createdBy: superAdminId },
    ])
    .onConflictDoNothing()

  console.log("FOUNDATION SEED COMPLETED")
}