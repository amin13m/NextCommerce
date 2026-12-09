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
    phone: text("phone"),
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

    avatarMediaId: integer("avatar_media_id").references(() => media.id, {
      onDelete: "set null",
    }),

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

  deletedAt: integer("deleted_at", { mode: "timestamp" }),
})


/* ================= NOTIFICATIONS ================= */
/**
 * Persistent staff notifications. A notification targets either one user or a
 * role (eligible role group). Per-user read state lives in
 * `notification_reads`, so one role broadcast can be read independently by
 * each member without duplicating rows.
 */
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id").references(() => users.id, {
      onDelete: "cascade",
    }),

    roleId: integer("role_id").references(() => roles.id, {
      onDelete: "cascade",
    }),

    /**
     * Separates staff operations from customer-facing events. Existing rows
     * default to the admin stream so customer queries can never see them.
     */
    audience: text("audience", {
      enum: ["admin", "customer"],
    })
      .notNull()
      .default("admin"),

    type: text("type").notNull().default("system"),

    title: text("title").notNull(),
    body: text("body").notNull(),

    priority: text("priority", {
      enum: ["low", "normal", "high", "urgent"],
    })
      .notNull()
      .default("normal"),

    /** Related entity for deep links and ownership checks. */
    entityType: text("entity_type"),
    entityId: integer("entity_id"),

    /** Validated application path; never an external URL. */
    href: text("href"),

    /** Stable key preventing duplicate delivery of the same event. */
    dedupeKey: text("dedupe_key"),

    isRead: integer("is_read", { mode: "boolean" }).default(false),

    expiresAt: integer("expires_at", { mode: "timestamp" }),
    archivedAt: integer("archived_at", { mode: "timestamp" }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    userIdx: index("notifications_user_idx").on(t.userId),
    roleIdx: index("notifications_role_idx").on(t.roleId),
    audienceIdx: index("notifications_audience_idx").on(t.audience),
    readIdx: index("notifications_read_idx").on(t.isRead),
    createdIdx: index("notifications_created_idx").on(t.createdAt),
    dedupeUnique: uniqueIndex("notifications_dedupe_unique").on(
      t.dedupeKey
    ),
  })
)

/* ================= NOTIFICATION READS ================= */
export const notificationReads = sqliteTable(
  "notification_reads",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    notificationId: integer("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    readAt: integer("read_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    uniqueRead: uniqueIndex("notification_reads_unique").on(
      t.notificationId,
      t.userId
    ),
    userIdx: index("notification_reads_user_idx").on(t.userId),
  })
)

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

/* ================= BRANDS ================= */
/**
 * First-class brand catalogue. `products.brand` is retained as a legacy text
 * snapshot for backwards compatibility; `products.brandId` is the canonical
 * association and is backfilled from the legacy text during migration.
 */
export const brands = sqliteTable(
  "brands",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    name: text("name").notNull(),
    slug: text("slug").notNull(),

    description: text("description"),
    website: text("website"),

    logoMediaId: integer("logo_media_id").references(() => media.id, {
      onDelete: "set null",
    }),

    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
  },
  (t) => ({
    nameUnique: uniqueIndex("brands_name_unique").on(t.name),
    slugUnique: uniqueIndex("brands_slug_unique").on(t.slug),
    activeIdx: index("brands_active_idx").on(t.isActive),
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
    brandId: integer("brand_id").references(() => brands.id, {
      onDelete: "set null",
    }),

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

  /**
   * Inactive variants stay attached to historical cart/order rows but are not
   * offered on the storefront and cannot be selected at checkout.
   */
  isActive: integer("is_active", { mode: "boolean" })
    .notNull()
    .default(true),

  imageUrl: text("image_url"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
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

/* ================= PRODUCT RECOMMENDATIONS ================= */
export const productRecommendations = sqliteTable(
  "product_recommendations",
  {
    sourceProductId: integer("source_product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    recommendedProductId: integer("recommended_product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    similarityScore: integer("similarity_score").notNull(),

    position: integer("position").notNull().default(0),

    generatedAt: integer("generated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    pk: uniqueIndex("product_recommendations_unique").on(
      t.sourceProductId,
      t.recommendedProductId
    ),
    sourceIdx: index("product_recommendations_source_idx").on(
      t.sourceProductId,
      t.position
    ),
    recommendedIdx: index("product_recommendations_recommended_idx").on(
      t.recommendedProductId
    ),
    generatedIdx: index("product_recommendations_generated_idx").on(
      t.generatedAt
    ),
  })
)

/* ================= PRODUCT RECOMMENDATION DIRTY ================= */
export const productRecommendationDirty = sqliteTable(
  "product_recommendation_dirty",
  {
    productId: integer("product_id")
      .primaryKey()
      .references(() => products.id, { onDelete: "cascade" }),

    reason: text("reason"),

    requestedAt: integer("requested_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    requestedIdx: index("product_recommendation_dirty_requested_idx").on(
      t.requestedAt
    ),
  })
)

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

    /**
     * The delivered order line that proves this customer may review the
     * product. Kept nullable for legacy/seeded reviews.
     */
    orderItemId: integer("order_item_id").references(() => orderItems.id, {
      onDelete: "set null",
    }),

    rating: integer("rating").notNull(),

    comment: text("comment"),

    status: text("status", {
      enum: ["pending", "approved", "rejected"],
    })
      .notNull()
      .default("pending"),

    moderatedBy: integer("moderated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    moderatedAt: integer("moderated_at", { mode: "timestamp" }),
    moderationNote: text("moderation_note"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    productIdx: index("reviews_product_idx").on(t.productId),
    userIdx: index("reviews_user_idx").on(t.userId),
    statusIdx: index("reviews_status_idx").on(t.status),
    createdIdx: index("reviews_created_idx").on(t.createdAt),
    orderItemIdx: index("reviews_order_item_idx").on(t.orderItemId),
    userProductUnique: uniqueIndex("reviews_user_product_unique").on(
      t.userId,
      t.productId
    ),
  })
)

/* ================= REVIEW HISTORY ================= */

/**
 * Immutable snapshots of customer edits and moderation decisions. The review
 * id is nullable so history survives a hard delete of the public row.
 */
export const reviewHistory = sqliteTable(
  "review_history",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    reviewId: integer("review_id").references(() => reviews.id, {
      onDelete: "set null",
    }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    rating: integer("rating").notNull(),
    comment: text("comment"),
    status: text("status", {
      enum: ["pending", "approved", "rejected"],
    }).notNull(),

    changeType: text("change_type", {
      enum: ["created", "edited", "moderated", "deleted"],
    }).notNull(),

    changedBy: integer("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    reviewIdx: index("review_history_review_idx").on(t.reviewId),
    userIdx: index("review_history_user_idx").on(t.userId),
    productIdx: index("review_history_product_idx").on(t.productId),
    createdIdx: index("review_history_created_idx").on(t.createdAt),
  })
)

/* ================= PRODUCT QUESTIONS ================= */

export const productQuestions = sqliteTable(
  "product_questions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    question: text("question").notNull(),

    status: text("status", {
      enum: ["pending", "answered", "closed"],
    })
      .notNull()
      .default("pending"),

    /** Latest answer; full answer history lives in product_question_answers. */
    answer: text("answer"),
    answeredBy: integer("answered_by").references(() => users.id, {
      onDelete: "set null",
    }),
    answeredAt: integer("answered_at", { mode: "timestamp" }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    productIdx: index("product_questions_product_idx").on(t.productId),
    userIdx: index("product_questions_user_idx").on(t.userId),
    statusIdx: index("product_questions_status_idx").on(t.status),
    createdIdx: index("product_questions_created_idx").on(t.createdAt),
  })
)

export const productQuestionAnswers = sqliteTable(
  "product_question_answers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    questionId: integer("question_id")
      .notNull()
      .references(() => productQuestions.id, { onDelete: "cascade" }),

    answer: text("answer").notNull(),

    answeredBy: integer("answered_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    questionIdx: index("product_question_answers_question_idx").on(
      t.questionId
    ),
    createdIdx: index("product_question_answers_created_idx").on(t.createdAt),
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
export const carts = sqliteTable(
  "carts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => ({
    userUnique: uniqueIndex("carts_user_unique").on(t.userId),
  })
)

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

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "cascade",
    }),

    quantity: integer("quantity").notNull().default(1),
  },
  (t) => ({
    cartIdx: index("cart_items_cart_idx").on(t.cartId),

    baseUnique: uniqueIndex("cart_items_base_unique")
      .on(t.cartId, t.productId)
      .where(sql`${t.variantId} IS NULL`),

    variantUnique: uniqueIndex("cart_items_variant_unique")
      .on(t.cartId, t.productId, t.variantId)
      .where(sql`${t.variantId} IS NOT NULL`),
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

    /**
     * Snapshot of the pre-coupon total and the applied coupon discount. Older
     * orders are backfilled with subtotal = total and discount = 0.
     */
    subtotal: integer("subtotal").notNull().default(0),
    discountTotal: integer("discount_total").notNull().default(0),
    couponId: integer("coupon_id"),
    couponCode: text("coupon_code"),

    shippingCity: text("shipping_city"),
    shippingStreet: text("shipping_street"),
    shippingPostalCode: text("shipping_postal_code"),

    paymentMethod: text("payment_method", {
      enum: ["cod", "online"],
    })
      .notNull()
      .default("cod"),

    /**
     * True while the stock for this order is still held by the order.
     * Cancellation restores stock only when this flag is set, which prevents
     * legacy/seeded orders from being restocked twice.
     */
    stockReserved: integer("stock_reserved", { mode: "boolean" })
      .notNull()
      .default(false),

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

    /**
     * Delivery is recorded by an administrator, while receipt confirmation is
     * a separate customer event. Keeping them apart prevents "delivered" from
     * being treated as proof that the customer received the parcel.
     */
    customerConfirmedAt: integer("customer_confirmed_at", {
      mode: "timestamp",
    }),

    customerConfirmedBy: integer("customer_confirmed_by").references(
      () => users.id,
      { onDelete: "set null" }
    ),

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

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),

    quantity: integer("quantity").notNull(),

    price: integer("price").notNull(),
  },
  (t) => ({
    orderIdx: index("order_items_order_idx").on(t.orderId),
  })
)

/* ================= PAYMENTS ================= */
export const payments = sqliteTable(
  "payments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),

    amount: integer("amount").notNull(),

    /**
     * Provider identifier (for example "cod" or "mock"). Kept as `gateway`
     * for backward compatibility with the existing payment data.
     */
    gateway: text("gateway").notNull(),

    status: text("status", {
      enum: [
        "pending",
        "success",
        "failed",
        "canceled",
        "expired",
        "refunded",
      ],
    }).default("pending"),

    /** Provider session reference / authority. */
    authority: text("authority"),

    /** Provider transaction id returned after a successful verification. */
    transactionId: text("transaction_id"),

    responseCode: text("response_code"),

    /** JSON payload containing provider/session metadata (never secrets). */
    metadata: text("metadata"),

    expiresAt: integer("expires_at", { mode: "timestamp" }),
    verifiedAt: integer("verified_at", { mode: "timestamp" }),
    refundedAt: integer("refunded_at", { mode: "timestamp" }),

    /**
     * COD collection is a distinct, auditable event. Online payments never set
     * these fields; they are verified by the provider instead.
     */
    collectedAt: integer("collected_at", { mode: "timestamp" }),
    collectedBy: integer("collected_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    orderIdx: index("payments_order_idx").on(t.orderId),
    authorityUnique: uniqueIndex("payments_authority_unique").on(t.authority),
  })
)

/* ================= PAYMENT EVENTS ================= */
export const paymentEvents = sqliteTable(
  "payment_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    paymentId: integer("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),

    type: text("type").notNull(),
    message: text("message"),
    responseCode: text("response_code"),
    metadata: text("metadata"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    paymentIdx: index("payment_events_payment_idx").on(t.paymentId),
  })
)

/* ================= ORDER STATUS HISTORY ================= */
export const orderStatusHistory = sqliteTable(
  "order_status_history",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id),

    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),

    /**
     * Distinguishes real status transitions from customer receipt
     * confirmations, which are separate events on an already delivered order.
     */
    eventType: text("event_type", {
      enum: ["status_change", "customer_confirmation"],
    })
      .notNull()
      .default("status_change"),

    changedBy: integer("changed_by").references(() => users.id),
    note: text("note"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    orderIdx: index("order_status_history_order_idx").on(t.orderId),
  })
)

/* ================= GUEST CART ================= */
export const guestCarts = sqliteTable(
  "guest_carts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    token: text("token").notNull().unique(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    tokenUnique: uniqueIndex("guest_carts_token_unique").on(t.token),
  })
)

export const guestCartItems = sqliteTable(
  "guest_cart_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    guestCartId: integer("guest_cart_id")
      .notNull()
      .references(() => guestCarts.id, { onDelete: "cascade" }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "cascade",
    }),

    quantity: integer("quantity").notNull().default(1),
  },
  (t) => ({
    cartIdx: index("guest_cart_items_cart_idx").on(t.guestCartId),

    baseUnique: uniqueIndex("guest_cart_items_base_unique")
      .on(t.guestCartId, t.productId)
      .where(sql`${t.variantId} IS NULL`),

    variantUnique: uniqueIndex("guest_cart_items_variant_unique")
      .on(t.guestCartId, t.productId, t.variantId)
      .where(sql`${t.variantId} IS NOT NULL`),
  })
)


/* ================= COUPONS ================= */
export const coupons = sqliteTable(
  "coupons",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    code: text("code").notNull().unique(),
    description: text("description"),

    percent: integer("percent").notNull().default(0),
    fixedAmount: integer("fixed_amount").notNull().default(0),
    maxDiscountAmount: integer("max_discount_amount"),

    minOrderAmount: integer("min_order_amount").notNull().default(0),
    maxUsage: integer("max_usage"),
    perUserLimit: integer("per_user_limit").notNull().default(1),
    usedCount: integer("used_count").notNull().default(0),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    startsAt: integer("starts_at", { mode: "timestamp" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    activeIdx: index("coupons_active_idx").on(t.isActive),
    expiresIdx: index("coupons_expires_idx").on(t.expiresAt),
  })
)

export const couponUsages = sqliteTable(
  "coupon_usages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    couponId: integer("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "cascade" }),

    orderId: integer("order_id").references(() => orders.id, {
      onDelete: "cascade",
    }),

    discountAmount: integer("discount_amount").notNull().default(0),

    usedAt: integer("used_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    couponIdx: index("coupon_usages_coupon_idx").on(t.couponId),
    userIdx: index("coupon_usages_user_idx").on(t.userId),
    orderIdx: index("coupon_usages_order_idx").on(t.orderId),
    orderUnique: uniqueIndex("coupon_usages_order_unique").on(
      t.couponId,
      t.orderId
    ),
  })
)

/* ================= STOREFRONT CONTENT / BANNERS ================= */
export const banners = sqliteTable(
  "banners",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    title: text("title").notNull(),
    subtitle: text("subtitle"),

    mediaId: integer("media_id").references(() => media.id, {
      onDelete: "set null",
    }),
    imageUrl: text("image_url"),
    linkUrl: text("link_url"),

    placement: text("placement", {
      enum: ["hero", "promotional"],
    })
      .notNull()
      .default("promotional"),

    sortOrder: integer("sort_order").notNull().default(0),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    startsAt: integer("starts_at", { mode: "timestamp" }),
    endsAt: integer("ends_at", { mode: "timestamp" }),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    placementIdx: index("banners_placement_idx").on(t.placement),
    activeIdx: index("banners_active_idx").on(t.isActive),
    sortIdx: index("banners_sort_idx").on(t.sortOrder),
  })
)

/* ================= CUSTOMER NOTES ================= */
export const customerNotes = sqliteTable(
  "customer_notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    authorId: integer("author_id").references(() => users.id, {
      onDelete: "set null",
    }),

    note: text("note").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    userIdx: index("customer_notes_user_idx").on(t.userId),
    createdIdx: index("customer_notes_created_idx").on(t.createdAt),
  })
)

/* ================= WALLET LEDGER ================= */
/**
 * Append-only wallet ledger. `users.wallet` is the cached balance and must
 * always equal the latest `balance_after`; adjustments are never destructive.
 */
export const walletTransactions = sqliteTable(
  "wallet_transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    amount: integer("amount").notNull(),
    balanceAfter: integer("balance_after").notNull(),

    reason: text("reason").notNull(),
    sourceType: text("source_type").notNull().default("adjustment"),
    sourceId: integer("source_id"),

    actorId: integer("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    userIdx: index("wallet_transactions_user_idx").on(t.userId),
    createdIdx: index("wallet_transactions_created_idx").on(t.createdAt),
  })
)

/* ================= CONTACT / SUPPORT INBOX ================= */
export const contactMessages = sqliteTable(
  "contact_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),

    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),

    subject: text("subject").notNull(),
    message: text("message").notNull(),

    status: text("status", {
      enum: ["new", "open", "replied", "closed"],
    })
      .notNull()
      .default("new"),

    assignedTo: integer("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    statusIdx: index("contact_messages_status_idx").on(t.status),
    assignedIdx: index("contact_messages_assigned_idx").on(t.assignedTo),
    userIdx: index("contact_messages_user_idx").on(t.userId),
    createdIdx: index("contact_messages_created_idx").on(t.createdAt),
  })
)

export const messageReplies = sqliteTable(
  "message_replies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    messageId: integer("message_id")
      .notNull()
      .references(() => contactMessages.id, { onDelete: "cascade" }),

    authorId: integer("author_id").references(() => users.id, {
      onDelete: "set null",
    }),

    body: text("body").notNull(),
    isStaff: integer("is_staff", { mode: "boolean" })
      .notNull()
      .default(true),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    messageIdx: index("message_replies_message_idx").on(t.messageId),
    createdIdx: index("message_replies_created_idx").on(t.createdAt),
  })
)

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

/* ================= WAREHOUSES ================= */
/**
 * Lightweight multi-warehouse readiness. A store can operate one default
 * warehouse today and add locations later without a branch-management system.
 */
export const warehouses = sqliteTable(
  "warehouses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    name: text("name").notNull(),
    code: text("code").notNull(),

    city: text("city"),
    address: text("address"),
    phone: text("phone"),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    isDefault: integer("is_default", { mode: "boolean" })
      .notNull()
      .default(false),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    codeUnique: uniqueIndex("warehouses_code_unique").on(t.code),
    defaultIdx: index("warehouses_default_idx").on(t.isDefault),
    activeIdx: index("warehouses_active_idx").on(t.isActive),
  })
)

/* ================= WAREHOUSE STOCK ================= */
/**
 * Per-location stock breakdown. `products.stock` and `productVariants.stock`
 * remain the storefront-authoritative aggregate; every mutation keeps the
 * default warehouse row in sync in the same transaction.
 */
export const warehouseStock = sqliteTable(
  "warehouse_stock",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    warehouseId: integer("warehouse_id")
      .notNull()
      .references(() => warehouses.id, { onDelete: "cascade" }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),

    stock: integer("stock").notNull().default(0),

    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    baseUnique: uniqueIndex("warehouse_stock_base_unique")
      .on(t.warehouseId, t.productId)
      .where(sql`${t.variantId} IS NULL`),
    variantUnique: uniqueIndex("warehouse_stock_variant_unique")
      .on(t.warehouseId, t.productId, t.variantId)
      .where(sql`${t.variantId} IS NOT NULL`),
    productIdx: index("warehouse_stock_product_idx").on(t.productId),
    variantIdx: index("warehouse_stock_variant_idx").on(t.variantId),
  })
)

/* ================= INVENTORY MOVEMENTS ================= */
/**
 * Unified, append-only ledger for Phase 4 operations. Legacy `inventory_logs`
 * rows remain readable and both sources are merged in the history UI.
 */
export const inventoryMovements = sqliteTable(
  "inventory_movements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    warehouseId: integer("warehouse_id").references(() => warehouses.id, {
      onDelete: "set null",
    }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),

    beforeStock: integer("before_stock").notNull(),
    afterStock: integer("after_stock").notNull(),
    delta: integer("delta").notNull(),

    reason: text("reason").notNull(),

    /** order | cancellation | adjustment | receiving | count */
    sourceType: text("source_type").notNull().default("adjustment"),
    sourceId: integer("source_id"),

    actorId: integer("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),

    metadata: text("metadata"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    productIdx: index("inventory_movements_product_idx").on(t.productId),
    variantIdx: index("inventory_movements_variant_idx").on(t.variantId),
    warehouseIdx: index("inventory_movements_warehouse_idx").on(t.warehouseId),
    sourceIdx: index("inventory_movements_source_idx").on(
      t.sourceType,
      t.sourceId
    ),
    createdIdx: index("inventory_movements_created_idx").on(t.createdAt),
  })
)

/* ================= INVENTORY RECEIPTS ================= */
export const inventoryReceipts = sqliteTable(
  "inventory_receipts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    warehouseId: integer("warehouse_id")
      .notNull()
      .references(() => warehouses.id),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),

    quantity: integer("quantity").notNull(),

    status: text("status", {
      enum: ["pending", "confirmed", "cancelled"],
    })
      .notNull()
      .default("pending"),

    reference: text("reference"),
    note: text("note"),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    confirmedBy: integer("confirmed_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    confirmedAt: integer("confirmed_at", { mode: "timestamp" }),
  },
  (t) => ({
    warehouseIdx: index("inventory_receipts_warehouse_idx").on(t.warehouseId),
    statusIdx: index("inventory_receipts_status_idx").on(t.status),
    createdIdx: index("inventory_receipts_created_idx").on(t.createdAt),
  })
)

/* ================= INVENTORY COUNTS ================= */
export const inventoryCounts = sqliteTable(
  "inventory_counts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    warehouseId: integer("warehouse_id")
      .notNull()
      .references(() => warehouses.id),

    status: text("status", {
      enum: ["pending", "confirmed", "cancelled"],
    })
      .notNull()
      .default("confirmed"),

    note: text("note"),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    confirmedBy: integer("confirmed_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    confirmedAt: integer("confirmed_at", { mode: "timestamp" }),
  },
  (t) => ({
    warehouseIdx: index("inventory_counts_warehouse_idx").on(t.warehouseId),
    statusIdx: index("inventory_counts_status_idx").on(t.status),
    createdIdx: index("inventory_counts_created_idx").on(t.createdAt),
  })
)

export const inventoryCountItems = sqliteTable(
  "inventory_count_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    countId: integer("count_id")
      .notNull()
      .references(() => inventoryCounts.id, { onDelete: "cascade" }),

    productId: integer("product_id")
      .notNull()
      .references(() => products.id),

    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),

    systemStock: integer("system_stock").notNull(),
    countedStock: integer("counted_stock").notNull(),

    discrepancyReason: text("discrepancy_reason"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    countIdx: index("inventory_count_items_count_idx").on(t.countId),
    productIdx: index("inventory_count_items_product_idx").on(t.productId),
  })
)

/* ================= FULFILLMENTS ================= */
/**
 * Operational fulfillment record, deliberately separate from `orders.status` so
 * warehouse/courier steps are auditable without expanding the customer-facing
 * status graph. Shipping milestones synchronise `orders.status` where needed.
 */
export const fulfillments = sqliteTable(
  "fulfillments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),

    warehouseId: integer("warehouse_id").references(() => warehouses.id, {
      onDelete: "set null",
    }),

    status: text("status", {
      enum: [
        "pending_review",
        "assigned",
        "picking",
        "picked",
        "packing",
        "packed",
        "ready_for_dispatch",
        "courier_assigned",
        "picked_up",
        "out_for_delivery",
        "delivered",
        "failed_delivery",
        "exception",
        "canceled",
      ],
    })
      .notNull()
      .default("pending_review"),

    assignedUserId: integer("assigned_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    courierId: integer("courier_id").references(() => users.id, {
      onDelete: "set null",
    }),

    /** Fallback snapshot for external couriers without a staff account. */
    courierName: text("courier_name"),
    courierPhone: text("courier_phone"),
    trackingCode: text("tracking_code"),

    failureReason: text("failure_reason"),
    exceptionNote: text("exception_note"),
    proofOfDelivery: text("proof_of_delivery"),
    notes: text("notes"),

    /** Optimistic concurrency guard for duplicate/submit-twice requests. */
    version: integer("version").notNull().default(0),

    assignedAt: integer("assigned_at", { mode: "timestamp" }),
    pickingStartedAt: integer("picking_started_at", { mode: "timestamp" }),
    pickedAt: integer("picked_at", { mode: "timestamp" }),
    packedAt: integer("packed_at", { mode: "timestamp" }),
    readyAt: integer("ready_at", { mode: "timestamp" }),
    courierAssignedAt: integer("courier_assigned_at", {
      mode: "timestamp",
    }),
    pickedUpAt: integer("picked_up_at", { mode: "timestamp" }),
    deliveredAt: integer("delivered_at", { mode: "timestamp" }),
    failedAt: integer("failed_at", { mode: "timestamp" }),
    canceledAt: integer("canceled_at", { mode: "timestamp" }),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    orderUnique: uniqueIndex("fulfillments_order_unique").on(t.orderId),
    statusIdx: index("fulfillments_status_idx").on(t.status),
    warehouseIdx: index("fulfillments_warehouse_idx").on(t.warehouseId),
    assignedIdx: index("fulfillments_assigned_idx").on(t.assignedUserId),
    courierIdx: index("fulfillments_courier_idx").on(t.courierId),
  })
)

export const fulfillmentHistory = sqliteTable(
  "fulfillment_history",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    fulfillmentId: integer("fulfillment_id")
      .notNull()
      .references(() => fulfillments.id, { onDelete: "cascade" }),

    eventType: text("event_type").notNull(),

    fromStatus: text("from_status"),
    toStatus: text("to_status"),

    actorId: integer("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),

    note: text("note"),
    metadata: text("metadata"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    fulfillmentIdx: index("fulfillment_history_fulfillment_idx").on(
      t.fulfillmentId
    ),
    createdIdx: index("fulfillment_history_created_idx").on(t.createdAt),
  })
)

/* ================= ADMIN LOGS ================= */
export const adminLogs = sqliteTable("admin_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),

  adminId: integer("admin_id")
    .references(() => users.id),

  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: integer("entity_id"),

  description: text("description"),

  /**
   * JSON metadata for before/after values and other non-sensitive context.
   * Never store passwords, tokens, session ids or payment verification hashes.
   */
  metadata: text("metadata"),

  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`),
})

/* ================= RBAC ROLES ================= */
/**
 * Roles are database-driven. The legacy `users.role` column is retained for
 * storefront display/customer filtering, but authorization never relies on it.
 */
export const roles = sqliteTable(
  "roles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    /** Stable machine key, e.g. super_admin or catalog_manager. */
    key: text("key").notNull(),

    /** Persian display name. */
    name: text("name").notNull(),
    description: text("description"),

    /** System roles ship with the app and cannot be deleted. */
    isSystem: integer("is_system", { mode: "boolean" })
      .notNull()
      .default(false),

    /** The super admin role implicitly owns every permission. */
    isSuperAdmin: integer("is_super_admin", { mode: "boolean" })
      .notNull()
      .default(false),

    /** Soft delete keeps historical assignments readable. */
    deletedAt: integer("deleted_at", { mode: "timestamp" }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    keyUnique: uniqueIndex("roles_key_unique").on(t.key),
    superIdx: index("roles_super_idx").on(t.isSuperAdmin),
  })
)

/* ================= RBAC PERMISSIONS ================= */
export const permissions = sqliteTable(
  "permissions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    /** Stable key, e.g. products.create. */
    key: text("key").notNull(),

    /** Persian display name. */
    name: text("name").notNull(),
    description: text("description"),

    /** Grouping metadata used by the permission matrix. */
    module: text("module").notNull(),
    action: text("action").notNull(),

    sortOrder: integer("sort_order").notNull().default(0),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    keyUnique: uniqueIndex("permissions_key_unique").on(t.key),
    moduleIdx: index("permissions_module_idx").on(t.module),
    sortIdx: index("permissions_sort_idx").on(t.sortOrder),
  })
)

/* ================= ROLE ↔ PERMISSION ================= */
export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),

    permissionId: integer("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    rolePermissionUnique: uniqueIndex(
      "role_permissions_role_permission_unique"
    ).on(t.roleId, t.permissionId),
    roleIdx: index("role_permissions_role_idx").on(t.roleId),
    permissionIdx: index("role_permissions_permission_idx").on(
      t.permissionId
    ),
  })
)

/* ================= STAFF PROFILE ================= */
/**
 * One row per user who has ever been staff. `isActive` gates admin access
 * independently from the customer account (`users.isActive`) and from roles.
 */
export const staffProfiles = sqliteTable(
  "staff_profiles",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    activeIdx: index("staff_profiles_active_idx").on(t.isActive),
  })
)

/* ================= USER ↔ ROLE (assignment history) ================= */
/**
 * A single row represents one user/role assignment. Revocation is a soft
 * update so the full assignment history remains available to administrators.
 */
export const userRoles = sqliteTable(
  "user_roles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),

    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),

    assignedBy: integer("assigned_by").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedAt: integer("assigned_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),

    revokedBy: integer("revoked_by").references(() => users.id, {
      onDelete: "set null",
    }),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),

    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    userRoleUnique: uniqueIndex("user_roles_user_role_unique").on(
      t.userId,
      t.roleId
    ),
    userIdx: index("user_roles_user_idx").on(t.userId),
    roleIdx: index("user_roles_role_idx").on(t.roleId),
    activeIdx: index("user_roles_active_idx").on(t.isActive),
  })
)

/* ================= TASKS ================= */
/**
 * Tasks are executable work items, deliberately separate from notifications.
 * A task may be assigned to a user, a role, or both. `dedupeKey` is unique only
 * while the task is open, allowing a later recurrence of the same business
 * event to create a new task without duplicating active work.
 */
export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    /** Machine type, e.g. order_review, order_fulfillment, inventory_receive. */
    type: text("type").notNull(),

    title: text("title").notNull(),
    description: text("description"),

    status: text("status", {
      enum: [
        "pending",
        "in_progress",
        "waiting",
        "completed",
        "cancelled",
      ],
    })
      .notNull()
      .default("pending"),

    priority: text("priority", {
      enum: ["low", "normal", "high", "urgent"],
    })
      .notNull()
      .default("normal"),

    assignedUserId: integer("assigned_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedRoleId: integer("assigned_role_id").references(() => roles.id, {
      onDelete: "set null",
    }),

    /** Related order/product/shipment/payment. */
    relatedType: text("related_type"),
    relatedId: integer("related_id"),

    dueDate: integer("due_date", { mode: "timestamp" }),

    notes: text("notes"),

    dedupeKey: text("dedupe_key"),

    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    completedAt: integer("completed_at", { mode: "timestamp" }),
    completedBy: integer("completed_by").references(() => users.id, {
      onDelete: "set null",
    }),

    cancelledAt: integer("cancelled_at", { mode: "timestamp" }),
    cancelledBy: integer("cancelled_by").references(() => users.id, {
      onDelete: "set null",
    }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    statusIdx: index("tasks_status_idx").on(t.status),
    priorityIdx: index("tasks_priority_idx").on(t.priority),
    assignedUserIdx: index("tasks_assigned_user_idx").on(t.assignedUserId),
    assignedRoleIdx: index("tasks_assigned_role_idx").on(t.assignedRoleId),
    dueIdx: index("tasks_due_idx").on(t.dueDate),
    relatedIdx: index("tasks_related_idx").on(t.relatedType, t.relatedId),
    /**
     * Only active tasks participate in dedupe. Completed/cancelled tasks keep
     * their key for history without blocking a future recurrence.
     */
    activeDedupeUnique: uniqueIndex("tasks_active_dedupe_unique")
      .on(t.dedupeKey)
      .where(
        sql`${t.dedupeKey} IS NOT NULL AND ${t.status} IN ('pending','in_progress','waiting')`
      ),
  })
)

/* ================= TASK HISTORY ================= */
/**
 * Append-only log for task creation, assignment changes, status transitions,
 * notes and completion/cancellation. The current task row is a projection of
 * this history.
 */
export const taskHistory = sqliteTable(
  "task_history",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    taskId: integer("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),

    eventType: text("event_type").notNull(),

    fromStatus: text("from_status"),
    toStatus: text("to_status"),

    fromUserId: integer("from_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    toUserId: integer("to_user_id").references(() => users.id, {
      onDelete: "set null",
    }),

    fromRoleId: integer("from_role_id").references(() => roles.id, {
      onDelete: "set null",
    }),
    toRoleId: integer("to_role_id").references(() => roles.id, {
      onDelete: "set null",
    }),

    actorId: integer("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),

    note: text("note"),
    metadata: text("metadata"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    taskIdx: index("task_history_task_idx").on(t.taskId),
    createdIdx: index("task_history_created_idx").on(t.createdAt),
  })
)

/* ================= STORE SETTINGS ================= */
/**
 * Persistent key/value store for the store configuration dashboard.
 *
 * Values are JSON encoded so booleans and numbers keep their type. The key
 * catalogue, validation and public/private classification live in
 * `src/app/feature/settings/defaults.ts`; this table is intentionally generic.
 */
export const storeSettings = sqliteTable(
  "store_settings",
  {
    key: text("key").primaryKey(),

    value: text("value").notNull(),

    updatedBy: integer("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),

    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    updatedIdx: index("store_settings_updated_idx").on(t.updatedAt),
  })
)

/* ================= SETTINGS CHANGE HISTORY ================= */
/**
 * One immutable row per changed setting. `previousValue` and `newValue` are
 * JSON encoded. Sensitive values are never written to this table because the
 * settings catalogue contains no secret/payment credential fields.
 */
export const settingsHistory = sqliteTable(
  "settings_history",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    key: text("key").notNull(),

    previousValue: text("previous_value"),
    newValue: text("new_value").notNull(),

    changedBy: integer("changed_by").references(() => users.id, {
      onDelete: "set null",
    }),

    metadata: text("metadata"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    keyIdx: index("settings_history_key_idx").on(t.key),
    createdIdx: index("settings_history_created_idx").on(t.createdAt),
  })
)

/* ================= ADMIN LOG CLEANUP EVIDENCE ================= */
export const adminLogCleanups = sqliteTable(
  "admin_log_cleanups",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    adminId: integer("admin_id")
      .notNull()
      .references(() => users.id),

    /** Logs strictly older than this instant were eligible for deletion. */
    cutoffAt: integer("cutoff_at", { mode: "timestamp" }).notNull(),

    deletedCount: integer("deleted_count").notNull().default(0),

    note: text("note"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    adminIdx: index("admin_log_cleanups_admin_idx").on(t.adminId),
    createdIdx: index("admin_log_cleanups_created_idx").on(t.createdAt),
  })
)