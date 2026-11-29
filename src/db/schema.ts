import {
  sqliteTable,
  integer,
  text,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

import { sql } from "drizzle-orm"

/* ================= USERS ================= */
export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),

    role: text("role", {
      enum: ["super_admin", "admin", "user"],
    })
      .notNull()
      .default("user"),

    wallet: integer("wallet").notNull().default(0),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    emailIdx: uniqueIndex("users_email_unique").on(t.email),
  })
)

/* ================= SESSIONS ================= */

export const sessions = sqliteTable("sessions",{
  id :integer().primaryKey({autoIncrement:true}),
  sessionId : text("session_id").notNull().unique(),
  userId : integer("user_id").notNull()
    .references(()=>users.id),

  expiresAt : integer("expires_at" , {mode:"timestamp"}).notNull(),
  createdAt : integer("created_at" , {mode: "timestamp"}).notNull()
    .default(sql`(unixepoch())`)
})



/* ================= ADDRESSES ================= */
export const addresses = sqliteTable("addresses", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  userId: integer("user_id")
    .notNull()
    .references(() => users.id),

  city: text("city").notNull(),
  street: text("street").notNull(),
  postalCode: text("postal_code").notNull(),

  isDefault: integer("is_default", { mode: "boolean" })
    .notNull()
    .default(false),
})


/* ================= NOTIFICATIONS ================= */
export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  userId: integer("user_id").references(() => users.id),

  title: text("title").notNull(),
  body: text("body").notNull(),

  isRead: integer("is_read", { mode: "boolean" }).default(false),

  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`),
})

/* ================= CATEGORIES ================= */
export const categories = sqliteTable(
	"categories",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),

		// ================= Identity =================
		name: text("name").notNull(),
		slug: text("slug").notNull(),

		// ================= Media =================
		image: text("image"),

		// ================= Hierarchy =================
		parentId: integer("parent_id"),

		// ================= Display =================
		description: text("description"),
		sortOrder: integer("sort_order").notNull().default(0),

		// ================= Status =================
		isActive: integer("is_active", { mode: "boolean" })
			.notNull()
			.default(true),

		// ================= SEO =================
		seoTitle: text("seo_title"),
		seoDescription: text("seo_description"),

		// ================= Dates =================
		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),

		updatedAt: integer("updated_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),

		deletedAt: integer("deleted_at", { mode: "timestamp" }),
	},
	(table) => ({
		nameUnique: uniqueIndex("categories_name_unique").on(table.name),
		slugUnique: uniqueIndex("categories_slug_unique").on(table.slug),
		parentIdx: index("categories_parent_idx").on(table.parentId),
		sortIdx: index("categories_sort_idx").on(table.sortOrder),
		activeIdx: index("categories_active_idx").on(table.isActive),
	})
)

/* ================= TAGS ================= */
export const tags = sqliteTable(
	"tags",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),

		name: text("name").notNull(),
		slug: text("slug").notNull(),

		createdAt: integer("created_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),

		updatedAt: integer("updated_at", { mode: "timestamp" })
			.notNull()
			.default(sql`(unixepoch())`),
	},
	(table) => ({
		nameUnique: uniqueIndex("tags_name_unique").on(table.name),
		slugUnique: uniqueIndex("tags_slug_unique").on(table.slug),
	})
)

/* ================= PRODUCTS ================= */
export const products = sqliteTable(
  "products",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    // ================= Identity =================
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    sku: text("sku").notNull(),
    brand: text("brand"),

    // ================= Content =================
    description: text("description"),
    shortDescription: text("short_description"),

    // ================= Pricing =================
    price: integer("price").notNull(),
    discount: integer("discount")
      .notNull()
      .default(0),

    // ================= Inventory =================
    stock: integer("stock")
      .notNull()
      .default(0),

    // ================= Review Cache =================
    rating: integer("rating").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),

    // ================= Status =================
    status: text("status", {enum: ["draft","active","archived",],})
      .notNull()
      .default("draft"),
    isFeatured: integer("is_featured", { mode: "boolean",})
      .notNull()
      .default(false),

    // ================= SEO =================
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),

    // ================= Dates =================
    createdAt: integer("created_at", {mode: "timestamp",}).notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", {mode: "timestamp",}).notNull()
      .default(sql`(unixepoch())`),
    publishedAt: integer("published_at", {mode: "timestamp",}),

    deletedAt: integer("deleted_at", {mode: "timestamp",}),
  },

  (t) => ({
    slugUnique: uniqueIndex("products_slug_unique").on( t.slug),
    skuUnique: uniqueIndex("products_sku_unique").on( t.sku),
    
    priceIdx: index("products_price_idx").on(t.price),
    
    statusIdx: index("products_status_idx").on( t.status),
    featuredIdx: index("products_featured_idx").on(t.isFeatured),
    createdIdx: index("products_created_idx").on( t.createdAt),
  })
);

/* ================= PRODUCT IMAGES ================= */
export const media = sqliteTable("media", {
    id: integer("id").primaryKey({autoIncrement:true}),

    filename: text("file_name").notNull(),
    originalName: text("original_name").notNull(),

    mediaType:text("media_type",{
      enum:[
        "product_image",
        "category_image",
        "brand_logo",
        "profile_image",
        "banner_image",
        "hero_image",
        "payment_proof",
        "review_image"
      ]
    }).notNull().default("product_image"),

    path: text("path").notNull(),
    url: text("url").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`),
})


export const productMedia = sqliteTable("product_media", {
  productId: integer("product_id").notNull().references(() => products.id),
  mediaId: integer("media_id").notNull().references(() => media.id),
  sortOrder: integer("sort_order").notNull().default(0),
  isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false)
});


/* ================= PRODUCT VARIANTS ================= */
export const productVariants = sqliteTable("product_variants", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  productId: integer("product_id")
    .references(() => products.id),

  sku: text("sku").unique(),

  color: text("color"),
  size: text("size"),

  price: integer("price"),
  stock: integer("stock").default(0),
})

/* ================= PRODUCT CATEGORY (M:N) ================= */
export const productCategories = sqliteTable(
  "product_categories",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
  },
  (t) => ({
    pk: uniqueIndex("product_category_unique").on(
      t.productId,
      t.categoryId
    ),
  })
)

/* ================= PRODUCT TAG (M:N) ================= */
export const productTags = sqliteTable(
  "product_tags",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id),
  },
  (t) => ({
    pk: uniqueIndex("product_tag_unique").on(
      t.productId,
      t.tagId
    ),
  })
)

/* ================= REVIEWS ================= */
export const reviews = sqliteTable(
  "reviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    rating: integer("rating").notNull(),

    comment: text("comment"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    productIdx: index("reviews_product_idx").on(t.productId),
    userIdx: index("reviews_user_idx").on(t.userId),
  })
)

/* ================= WISHLIST ================= */
export const wishlist = sqliteTable(
  "wishlist",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
  },
  (t) => ({
    unique: uniqueIndex("wishlist_unique").on(
      t.userId,
      t.productId
    ),
  })
)

/* ================= CART ================= */
export const carts = sqliteTable("carts", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
})

export const cartItems = sqliteTable(
  "cart_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    cartId: integer("cart_id")
      .notNull()
      .references(() => carts.id),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    quantity: integer("quantity").notNull().default(1),
  },
  (t) => ({
    cartIdx: index("cart_items_cart_idx").on(t.cartId),
  })
)

/* ================= ORDERS ================= */
export const orders = sqliteTable(
  "orders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id),

    addressId: integer("address_id")
      .notNull()
      .references(() => addresses.id),

    total: integer("total").notNull().default(0),

    status: text("status", {
      enum: [
        "pending",
        "paid",
        "processing",
        "shipped",
        "delivered",
        "canceled",
      ],
    }).default("pending"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    userIdx: index("orders_user_idx").on(t.userId),
    statusIdx: index("orders_status_idx").on(t.status),
  })
)

/* ================= ORDER ITEMS ================= */
export const orderItems = sqliteTable(
  "order_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    quantity: integer("quantity").notNull(),

    price: integer("price").notNull(),
  },
  (t) => ({
    orderIdx: index("order_items_order_idx").on(t.orderId),
  })
)

/* ================= PAYMENTS ================= */
export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id),

  amount: integer("amount").notNull(),

  gateway: text("gateway").notNull(),

  status: text("status", {
    enum: ["pending", "success", "failed"],
  }).default("pending"),

  authority: text("authority"),
})

/* ================= COUPONS ================= */
export const coupons = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  code: text("code").notNull().unique(),

  percent: integer("percent").notNull(),

  maxUsage: integer("max_usage"),
  usedCount: integer("used_count").default(0),

  expiresAt: integer("expires_at", { mode: "timestamp" }),
})

export const couponUsages = sqliteTable("coupon_usages", {
  userId: integer("user_id").references(() => users.id),

  couponId: integer("coupon_id").references(() => coupons.id),
})

/* ================= INVENTORY LOGS ================= */
export const inventoryLogs = sqliteTable("inventory_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  productId: integer("product_id")
    .references(() => products.id),

  beforeStock: integer("before_stock"),
  afterStock: integer("after_stock"),

  reason: text("reason"),

  createdAt: integer("created_at", { mode: "timestamp" }),
})

/* ================= ADMIN LOGS ================= */
export const adminLogs = sqliteTable("admin_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  adminId: integer("admin_id")
    .references(() => users.id),

  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: integer("entity_id"),

  description: text("description"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`),
})