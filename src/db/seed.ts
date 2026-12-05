import { fakerFA as faker } from "@faker-js/faker"
import { db } from "./index"
import { eq } from "drizzle-orm"
import argon2 from "argon2"

import {
  users,
  addresses,
  sessions,
  notifications,
  categories,
  products,
  media,
  productMedia,
  productVariants,
  productCategories,
  reviews,
  wishlist,
  carts,
  cartItems,
  orders,
  orderItems,
  payments,
  coupons,
  couponUsages,
  inventoryLogs,
  adminLogs,
  staffProfiles,
  userRoles,
} from "./schema"
import { hashPassword } from "@/app/feature/auth/password"
import { NewMedia } from "@/app/feature/media/types"
import { seedRbac } from "./rbac-seed"

async function seed() {
  console.log("🌱 FULL PRODUCTION SEED STARTING ...")

  /* ================= CLEAN ================= */
  await db.delete(inventoryLogs)
  await db.delete(adminLogs)

  await db.delete(payments)

  await db.delete(orderItems)
  await db.delete(orders)

  await db.delete(cartItems)
  await db.delete(carts)

  await db.delete(reviews)
  await db.delete(wishlist)

  await db.delete(productVariants)
  await db.delete(productMedia);
  await db.delete(media);
  await db.delete(productCategories)

  await db.delete(products)
  await db.delete(categories)

  await db.delete(addresses)
  await db.delete(notifications)
  await db.delete(sessions)

  await db.delete(userRoles)
  await db.delete(staffProfiles)

  await db.delete(users)
  const defaultPasswordHash = await hashPassword("123456");
  /* ================= USERS ================= */
  await db.insert(users).values(
    Array.from({ length: 50 }).map((_, i) => ({
      name: faker.person.fullName(),
      email: faker.internet.email().toLowerCase(),
      passwordHash: defaultPasswordHash,
      role:
        i === 0
          ? "super_admin"
          : i < 5
          ? "admin"
          : "user",
      wallet: faker.number.int({ min: 0, max: 10_000_000 }),
    })) as any
  )

  const allUsers = await db.select().from(users)

  /* ================= RBAC ================= */
  await seedRbac()

  /* ================= ADDRESSES ================= */
  await db.insert(addresses).values(
    allUsers.flatMap((u) =>
      Array.from({
        length: faker.number.int({ min: 1, max: 3 }),
      }).map(() => ({
        userId: u.id,
        city: faker.location.city(),
        street: faker.location.streetAddress(),
        postalCode: faker.location.zipCode(),
        isDefault: false,
      }))
    )
  )

  const allAddresses = await db.select().from(addresses)

 /* ================= CATEGORIES ================= */
/* ================= CATEGORIES ================= */

const categorySeed = [
	{
		name: "الکترونیک",
		slug: "electronics",
		image: "/images/categories/electronics.jpg",
		description: "محصولات الکترونیکی و دیجیتال",
		sortOrder: 1,
		isActive: true,
		seoTitle: "خرید محصولات الکترونیکی",
		seoDescription:
			"خرید انواع محصولات الکترونیکی با بهترین قیمت",
	},

	{
		name: "موبایل",
		slug: "mobile",
		image: "/images/categories/mobile.jpg",
		description: "انواع گوشی موبایل و لوازم جانبی",
		sortOrder: 2,
		isActive: true,
		seoTitle: "خرید موبایل",
		seoDescription:
			"خرید انواع گوشی موبایل و تجهیزات مرتبط",
	},

	{
		name: "لپ‌تاپ",
		slug: "laptops",
		image: "/images/categories/laptops.jpg",
		description: "انواع لپ‌تاپ و کامپیوتر قابل حمل",
		sortOrder: 3,
		isActive: true,
		seoTitle: "خرید لپ‌تاپ",
		seoDescription:
			"خرید انواع لپ‌تاپ برای کار، تحصیل و گیمینگ",
	},

	{
		name: "پوشاک",
		slug: "clothing",
		image: "/images/categories/clothing.jpg",
		description: "انواع پوشاک و لباس",
		sortOrder: 4,
		isActive: true,
		seoTitle: "خرید پوشاک",
		seoDescription:
			"انواع لباس و پوشاک با کیفیت",
	},

	{
		name: "کتاب",
		slug: "books",
		image: "/images/categories/books.jpg",
		description: "کتاب‌های آموزشی، تخصصی و عمومی",
		sortOrder: 5,
		isActive: true,
		seoTitle: "خرید کتاب",
		seoDescription:
			"خرید انواع کتاب‌های آموزشی و عمومی",
	},

	{
		name: "گیمینگ",
		slug: "gaming",
		image: "/images/categories/gaming.jpg",
		description: "محصولات و تجهیزات گیمینگ",
		sortOrder: 6,
		isActive: true,
		seoTitle: "خرید تجهیزات گیمینگ",
		seoDescription:
			"خرید تجهیزات و لوازم گیمینگ",
	},

	{
		name: "خانه",
		slug: "home",
		image: "/images/categories/home.jpg",
		description: "محصولات کاربردی خانه",
		sortOrder: 7,
		isActive: true,
		seoTitle: "خرید لوازم خانه",
		seoDescription:
			"خرید انواع محصولات و لوازم کاربردی خانه",
	},
]

await db
	.insert(categories)
	.values(categorySeed)

const allCategories = await db
	.select()
	.from(categories)
  
  /* ================= PRODUCTS ================= */
  await db.insert(products).values(
  Array.from({ length: 200 }).map(() => {
    const name = faker.commerce.productName();

    return {
      name,

      slug: faker.helpers.slugify(name+ Math.random()).toLowerCase(),

      sku: `SKU-${faker.string.alphanumeric(10).toUpperCase()}`,

      brand: faker.helpers.arrayElement([
        "Apple",
        "Samsung",
        "Sony",
        "Xiaomi",
        "Asus",
        "LG",
        "Lenovo",
        "HP",
        "MSI",
      ]),

      description:
        faker.commerce.productDescription(),

      shortDescription:
        faker.lorem.sentence(),

      price: faker.number.int({
        min: 100_000,
        max: 80_000_000,
      }),

      discount: faker.number.int({
        min: 0,
        max: 60,
      }),

      stock: faker.number.int({
        min: 0,
        max: 300,
      }),

      rating: faker.number.int({
        min: 0,
        max: 5,
      }),

      ratingCount: faker.number.int({
        min: 0,
        max: 500,
      }),

      status: faker.helpers.arrayElement([
        "draft",
        "active",
        "active",
        "active",
        "archived",
      ]),

      isFeatured:
        faker.datatype.boolean(0.2),

      seoTitle: `${name} | فروشگاه آنلاین`,

      seoDescription:
        faker.lorem.sentence(),

      publishedAt: faker.date.recent({
        days: 120,
      }),
    };
  }) as any
  );

  const allProducts = await db.select().from(products);

  

/* ================= PRODUCT MEDIA ================= */
for(const product of allProducts){
  const mediaData:NewMedia[]=Array.from({length:3}).map((_,index)=>({
    filename:`${faker.string.uuid()}.webp`,
    originalName:`image-${index+1}.jpg`,
    mediaType:"product_image",
    path:`public/uploads/${faker.string.uuid()}.webp`,
    url:`https://picsum.photos/1200/1200?random=${faker.number.int({min:1,max:100000})}`
  }));

  const created=await db
    .insert(media)
    .values(mediaData)
    .returning({id:media.id});

  await db.insert(productMedia).values(
    created.map((m,index)=>({
      productId:product.id,
      mediaId:m.id,
      sortOrder:index,
      isPrimary:index===0
    }))
  );
}

  /* ================= PRODUCT CATEGORIES ================= */
  await db.insert(productCategories).values(
    allProducts.flatMap((p) => {
      const cats = faker.helpers.arrayElements(allCategories, 2)
      return cats.map((c) => ({
        productId: p.id,
        categoryId: c.id,
      }))
    })
  )

  /* ================= WISHLIST ================= */
  await db.insert(wishlist).values(
    allUsers.flatMap((u) =>
      faker.helpers.arrayElements(allProducts, 10).map((p) => ({
        userId: u.id,
        productId: p.id,
      }))
    )
  )

  /* ================= CARTS ================= */
  await db.insert(carts).values(
    allUsers.map((u) => ({
      userId: u.id,
    }))
  )

  const allCarts = await db.select().from(carts)

  await db.insert(cartItems).values(
    allCarts.flatMap((c) =>
      faker.helpers.arrayElements(allProducts, 5).map((p) => ({
        cartId: c.id,
        productId: p.id,
        quantity: faker.number.int({ min: 1, max: 3 }),
      }))
    )
  )

  /* ================= ORDERS ================= */
  for (let i = 0; i < 150; i++) {
    const user = faker.helpers.arrayElement(allUsers)

    const address = faker.helpers.arrayElement(
      allAddresses.filter((a) => a.userId === user.id)
    )

    const inserted = await db
      .insert(orders)
      .values({
        userId: user.id,
        addressId: address.id,
        total: 0,
        status: faker.helpers.arrayElement([
          "pending",
          "paid",
          "processing",
          "shipped",
          "delivered",
        ]),
      })
      .returning({ id: orders.id })

    const orderId = inserted[0].id

    const items = faker.helpers.arrayElements(allProducts, 5)

    let total = 0

    for (const p of items) {
      const qty = faker.number.int({ min: 1, max: 3 })

      const price =
        p.price - Math.floor((p.price * p.discount) / 100)

      total += price * qty

      await db.insert(orderItems).values({
        orderId,
        productId: p.id,
        quantity: qty,
        price,
      })

      await db.insert(inventoryLogs).values({
        productId: p.id,
        beforeStock: p.stock,
        afterStock: p.stock - qty,
        reason: "purchase",
      })
    }

    await db
      .update(orders)
      .set({ total })
      .where(eq(orders.id, orderId))
  }

  /* ================= PAYMENTS ================= */
  const allOrders = await db.select().from(orders)

  await db.insert(payments).values(
    allOrders.map((o) => {
      /*
       * Keep seeded payment data consistent with the order payment method:
       * COD orders are unpaid until an explicit collection, while online
       * orders carry a provider reference.
       */
      const isCod = o.paymentMethod === "cod"

      return {
        orderId: o.id,
        amount: o.total,
        gateway: isCod
          ? "cod"
          : faker.helpers.arrayElement([
              "stripe",
              "zarinpal",
              "paypal",
            ]),
        status: isCod
          ? "pending"
          : faker.helpers.arrayElement([
              "pending",
              "success",
              "failed",
            ] as const),
        authority: isCod ? null : faker.string.uuid(),
      }
    })
  )

  /* ================= REVIEWS ================= */
  await db.insert(reviews).values(
    allUsers.flatMap((u) =>
      faker.helpers.arrayElements(allProducts, 8).map((p) => ({
        userId: u.id,
        productId: p.id,
        rating: faker.number.int({ min: 1, max: 5 }),
        comment: faker.lorem.sentence(),
      }))
    )
  )

  /* ================= NOTIFICATIONS ================= */
  await db.insert(notifications).values(
    allUsers.map((u) => ({
      userId: u.id,
      title: "خوش آمدید",
      body: "به فروشگاه ما خوش آمدید 🎉",
    }))
  )

  /* ================= ADMIN LOGS ================= */
  await db.insert(adminLogs).values(
    allUsers
      .filter((u) => u.role !== "user")
      .map((a) => ({
        adminId: a.id,
        action: "INIT_SYSTEM",
        entity: "system",
        entityId: null,
        description: "full seed executed",
      }))
  )

  console.log("🎉 FULL PRODUCTION SEED COMPLETED")
}

/* ================= RUNNER ================= */
seed()
  .then(() => {
    console.log("DONE")
    process.exit(0)
  })
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })