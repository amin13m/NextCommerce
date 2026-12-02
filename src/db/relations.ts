import { relations } from "drizzle-orm"


import {
  users,
  addresses,
  sessions,
  notifications,
  categories,
  tags,
  products,
  productVariants,
  productCategories,
  productTags,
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
  productMedia,
  media,
  orderStatusHistory,
  paymentEvents,
  guestCarts,
  guestCartItems,
  adminLogCleanups,
} from "./schema"

/* ================= USERS ================= */
export const usersRelations = relations(users, ({ one, many }) => ({
  addresses: many(addresses),
  sessions: many(sessions),
  notifications: many(notifications),

  orders: many(orders),
  reviews: many(reviews),
  wishlist: many(wishlist),
  carts: many(carts),

  adminLogs: many(adminLogs),
  couponUsages: many(couponUsages),

  avatar: one(media, {
    fields: [users.avatarMediaId],
    references: [media.id],
  }),
}))

/* ================= ADDRESSES ================= */
export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, {
    fields: [addresses.userId],
    references: [users.id],
  }),
}))

/* ================= SESSIONS ================= */
export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}))

/* ================= NOTIFICATIONS ================= */
export const notificationsRelations = relations(
  notifications,
  ({ one }) => ({
    user: one(users, {
      fields: [notifications.userId],
      references: [users.id],
    }),
  })
)

/* ================= PRODUCTS ================= */
export const productsRelations=relations(products,({many})=>({
  variants:many(productVariants),
  reviews:many(reviews),
  wishlist:many(wishlist),
  orderItems:many(orderItems),
  productCategories:many(productCategories),
  productTags:many(productTags),
  inventoryLogs:many(inventoryLogs),
  productMedia:many(productMedia)
}));

/* ================= PRODUCT IMAGES ================= */

export const mediaRelations=relations(media,({many})=>({
  products:many(productMedia)
}));


export const productMediaRelations=relations(productMedia,({one})=>({
  product:one(products,{
    fields:[productMedia.productId],
    references:[products.id]
  }),
  media:one(media,{
    fields:[productMedia.mediaId],
    references:[media.id]
  })
}));

/* ================= PRODUCT VARIANTS ================= */
export const productVariantsRelations = relations(
  productVariants,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productVariants.productId],
      references: [products.id],
    }),

    cartItems: many(cartItems),
  })
)

/* ================= CATEGORIES ================= */
export const categoriesRelations = relations(
  categories,
  ({ many }) => ({
    productCategories: many(productCategories),
  })
)

/* ================= PRODUCT CATEGORIES (M:N) ================= */
export const productCategoriesRelations = relations(
  productCategories,
  ({ one }) => ({
    product: one(products, {
      fields: [productCategories.productId],
      references: [products.id],
    }),

    category: one(categories, {
      fields: [productCategories.categoryId],
      references: [categories.id],
    }),
  })
)

/* ================= TAGS ================= */
export const tagsRelations = relations(
  tags,
  ({ many }) => ({
    productTags: many(productTags),
  })
)

/* ================= PRODUCT TAGS (M:N) ================= */
export const productTagsRelations = relations(
  productTags,
  ({ one }) => ({
    product: one(products, {
      fields: [productTags.productId],
      references: [products.id],
    }),

    tag: one(tags, {
      fields: [productTags.tagId],
      references: [tags.id],
    }),
  })
)

/* ================= REVIEWS ================= */
export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
  }),

  product: one(products, {
    fields: [reviews.productId],
    references: [products.id],
  }),
}))

/* ================= WISHLIST ================= */
export const wishlistRelations = relations(wishlist, ({ one }) => ({
  user: one(users, {
    fields: [wishlist.userId],
    references: [users.id],
  }),

  product: one(products, {
    fields: [wishlist.productId],
    references: [products.id],
  }),
}))

/* ================= CART ================= */
export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, {
    fields: [carts.userId],
    references: [users.id],
  }),

  items: many(cartItems),
}))

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, {
    fields: [cartItems.cartId],
    references: [carts.id],
  }),

  product: one(products, {
    fields: [cartItems.productId],
    references: [products.id],
  }),

  variant: one(productVariants, {
    fields: [cartItems.variantId],
    references: [productVariants.id],
  }),
}))

/* ================= ORDERS ================= */
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),

  address: one(addresses, {
    fields: [orders.addressId],
    references: [addresses.id],
  }),

  customerConfirmedByUser: one(users, {
    fields: [orders.customerConfirmedBy],
    references: [users.id],
  }),

  items: many(orderItems),
  payment: many(payments),
  statusHistory: many(orderStatusHistory),
}))

/* ================= ORDER ITEMS ================= */
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),

  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}))

/* ================= PAYMENTS ================= */
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
  collectedByUser: one(users, {
    fields: [payments.collectedBy],
    references: [users.id],
  }),
  events: many(paymentEvents),
}))

export const paymentEventsRelations = relations(
  paymentEvents,
  ({ one }) => ({
    payment: one(payments, {
      fields: [paymentEvents.paymentId],
      references: [payments.id],
    }),
  })
)

/* ================= ORDER STATUS HISTORY ================= */
export const orderStatusHistoryRelations = relations(
  orderStatusHistory,
  ({ one }) => ({
    order: one(orders, {
      fields: [orderStatusHistory.orderId],
      references: [orders.id],
    }),
    changedByUser: one(users, {
      fields: [orderStatusHistory.changedBy],
      references: [users.id],
    }),
  })
)

/* ================= GUEST CART ================= */
export const guestCartsRelations = relations(
  guestCarts,
  ({ many }) => ({
    items: many(guestCartItems),
  })
)

export const guestCartItemsRelations = relations(
  guestCartItems,
  ({ one }) => ({
    cart: one(guestCarts, {
      fields: [guestCartItems.guestCartId],
      references: [guestCarts.id],
    }),
    product: one(products, {
      fields: [guestCartItems.productId],
      references: [products.id],
    }),
    variant: one(productVariants, {
      fields: [guestCartItems.variantId],
      references: [productVariants.id],
    }),
  })
)

/* ================= COUPONS ================= */
export const couponsRelations = relations(coupons, ({ many }) => ({
  usages: many(couponUsages),
}))

export const couponUsagesRelations = relations(
  couponUsages,
  ({ one }) => ({
    coupon: one(coupons, {
      fields: [couponUsages.couponId],
      references: [coupons.id],
    }),

    user: one(users, {
      fields: [couponUsages.userId],
      references: [users.id],
    }),
  })
)

/* ================= INVENTORY LOGS ================= */
export const inventoryLogsRelations = relations(
  inventoryLogs,
  ({ one }) => ({
    product: one(products, {
      fields: [inventoryLogs.productId],
      references: [products.id],
    }),
  })
)

/* ================= ADMIN LOGS ================= */
export const adminLogsRelations = relations(adminLogs, ({ one }) => ({
  admin: one(users, {
    fields: [adminLogs.adminId],
    references: [users.id],
  }),
}))

/* ================= ADMIN LOG CLEANUPS ================= */
export const adminLogCleanupsRelations = relations(
  adminLogCleanups,
  ({ one }) => ({
    admin: one(users, {
      fields: [adminLogCleanups.adminId],
      references: [users.id],
    }),
  })
)