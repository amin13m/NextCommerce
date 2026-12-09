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
  productRecommendations,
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
  roles,
  permissions,
  rolePermissions,
  staffProfiles,
  userRoles,
  notificationReads,
  tasks,
  taskHistory,
  warehouses,
  warehouseStock,
  inventoryMovements,
  inventoryReceipts,
  inventoryCounts,
  inventoryCountItems,
  fulfillments,
  fulfillmentHistory,
  brands,
  banners,
  customerNotes,
  walletTransactions,
  contactMessages,
  messageReplies,
} from "./schema"

/* ================= USERS ================= */
export const usersRelations = relations(users, ({ one, many }) => ({
  addresses: many(addresses),
  sessions: many(sessions),
  notifications: many(notifications),
  customerNotes: many(customerNotes),
  walletTransactions: many(walletTransactions),
  contactMessages: many(contactMessages),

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

  staffProfile: one(staffProfiles, {
    fields: [users.id],
    references: [staffProfiles.userId],
    relationName: "staff_profile_user",
  }),

  roleAssignments: many(userRoles, {
    relationName: "user_role_assignments",
  }),
}))

/* ================= RBAC ROLES ================= */
export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(rolePermissions),
  assignments: many(userRoles),
}))

/* ================= RBAC PERMISSIONS ================= */
export const permissionsRelations = relations(
  permissions,
  ({ many }) => ({
    roles: many(rolePermissions),
  })
)

/* ================= ROLE ↔ PERMISSION ================= */
export const rolePermissionsRelations = relations(
  rolePermissions,
  ({ one }) => ({
    role: one(roles, {
      fields: [rolePermissions.roleId],
      references: [roles.id],
    }),
    permission: one(permissions, {
      fields: [rolePermissions.permissionId],
      references: [permissions.id],
    }),
  })
)

/* ================= STAFF PROFILE ================= */
export const staffProfilesRelations = relations(
  staffProfiles,
  ({ one }) => ({
    user: one(users, {
      fields: [staffProfiles.userId],
      references: [users.id],
      relationName: "staff_profile_user",
    }),
    creator: one(users, {
      fields: [staffProfiles.createdBy],
      references: [users.id],
      relationName: "staff_profile_creator",
    }),
  })
)

/* ================= USER ↔ ROLE ================= */
export const userRolesRelations = relations(
  userRoles,
  ({ one }) => ({
    user: one(users, {
      fields: [userRoles.userId],
      references: [users.id],
      relationName: "user_role_assignments",
    }),
    role: one(roles, {
      fields: [userRoles.roleId],
      references: [roles.id],
    }),
    assignedByUser: one(users, {
      fields: [userRoles.assignedBy],
      references: [users.id],
      relationName: "user_role_assigned_by",
    }),
    revokedByUser: one(users, {
      fields: [userRoles.revokedBy],
      references: [users.id],
      relationName: "user_role_revoked_by",
    }),
  })
)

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
  ({ one, many }) => ({
    user: one(users, {
      fields: [notifications.userId],
      references: [users.id],
    }),
    role: one(roles, {
      fields: [notifications.roleId],
      references: [roles.id],
    }),
    reads: many(notificationReads),
  })
)

export const notificationReadsRelations = relations(
  notificationReads,
  ({ one }) => ({
    notification: one(notifications, {
      fields: [notificationReads.notificationId],
      references: [notifications.id],
    }),
    user: one(users, {
      fields: [notificationReads.userId],
      references: [users.id],
    }),
  })
)

/* ================= TASKS ================= */
export const tasksRelations = relations(tasks, ({ one, many }) => ({
  assignedUser: one(users, {
    fields: [tasks.assignedUserId],
    references: [users.id],
    relationName: "task_assigned_user",
  }),
  assignedRole: one(roles, {
    fields: [tasks.assignedRoleId],
    references: [roles.id],
  }),
  createdByUser: one(users, {
    fields: [tasks.createdBy],
    references: [users.id],
    relationName: "task_created_by",
  }),
  completedByUser: one(users, {
    fields: [tasks.completedBy],
    references: [users.id],
    relationName: "task_completed_by",
  }),
  cancelledByUser: one(users, {
    fields: [tasks.cancelledBy],
    references: [users.id],
    relationName: "task_cancelled_by",
  }),
  history: many(taskHistory),
}))

export const taskHistoryRelations = relations(
  taskHistory,
  ({ one }) => ({
    task: one(tasks, {
      fields: [taskHistory.taskId],
      references: [tasks.id],
    }),
    actor: one(users, {
      fields: [taskHistory.actorId],
      references: [users.id],
      relationName: "task_history_actor",
    }),
  })
)

/* ================= PRODUCTS ================= */
export const productsRelations=relations(products,({one,many})=>({
  brandRecord: one(brands, {
    fields: [products.brandId],
    references: [brands.id],
  }),
  variants:many(productVariants),
  reviews:many(reviews),
  wishlist:many(wishlist),
  orderItems:many(orderItems),
  productCategories:many(productCategories),
  productTags:many(productTags),
  recommendationRows:many(productRecommendations, {
    relationName: "source_recommendations",
  }),
  inventoryLogs:many(inventoryLogs),
  productMedia:many(productMedia)
}));

/* ================= BRANDS ================= */
export const brandsRelations = relations(brands, ({ one, many }) => ({
  logo: one(media, {
    fields: [brands.logoMediaId],
    references: [media.id],
  }),
  products: many(products),
}));

/* ================= BANNERS ================= */
export const bannersRelations = relations(banners, ({ one }) => ({
  media: one(media, {
    fields: [banners.mediaId],
    references: [media.id],
  }),
  creator: one(users, {
    fields: [banners.createdBy],
    references: [users.id],
  }),
}));

/* ================= CUSTOMER NOTES / WALLET ================= */
export const customerNotesRelations = relations(
  customerNotes,
  ({ one }) => ({
    user: one(users, {
      fields: [customerNotes.userId],
      references: [users.id],
    }),
    author: one(users, {
      fields: [customerNotes.authorId],
      references: [users.id],
      relationName: "customer_note_author",
    }),
  })
)

export const walletTransactionsRelations = relations(
  walletTransactions,
  ({ one }) => ({
    user: one(users, {
      fields: [walletTransactions.userId],
      references: [users.id],
    }),
    actor: one(users, {
      fields: [walletTransactions.actorId],
      references: [users.id],
      relationName: "wallet_transaction_actor",
    }),
  })
)

/* ================= CONTACT MESSAGES ================= */
export const contactMessagesRelations = relations(
  contactMessages,
  ({ one, many }) => ({
    user: one(users, {
      fields: [contactMessages.userId],
      references: [users.id],
    }),
    assignee: one(users, {
      fields: [contactMessages.assignedTo],
      references: [users.id],
      relationName: "contact_message_assignee",
    }),
    replies: many(messageReplies),
  })
)

export const messageRepliesRelations = relations(
  messageReplies,
  ({ one }) => ({
    message: one(contactMessages, {
      fields: [messageReplies.messageId],
      references: [contactMessages.id],
    }),
    author: one(users, {
      fields: [messageReplies.authorId],
      references: [users.id],
    }),
  })
)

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

/* ================= PRODUCT RECOMMENDATIONS ================= */
export const productRecommendationsRelations = relations(
  productRecommendations,
  ({ one }) => ({
    sourceProduct: one(products, {
      fields: [productRecommendations.sourceProductId],
      references: [products.id],
      relationName: "source_recommendations",
    }),
    recommendedProduct: one(products, {
      fields: [productRecommendations.recommendedProductId],
      references: [products.id],
      relationName: "recommended_product",
    }),
  })
)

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

/* ================= WAREHOUSES ================= */
export const warehousesRelations = relations(warehouses, ({ many }) => ({
  stock: many(warehouseStock),
  receipts: many(inventoryReceipts),
  counts: many(inventoryCounts),
  fulfillments: many(fulfillments),
}))

export const warehouseStockRelations = relations(
  warehouseStock,
  ({ one }) => ({
    warehouse: one(warehouses, {
      fields: [warehouseStock.warehouseId],
      references: [warehouses.id],
    }),
    product: one(products, {
      fields: [warehouseStock.productId],
      references: [products.id],
    }),
    variant: one(productVariants, {
      fields: [warehouseStock.variantId],
      references: [productVariants.id],
    }),
  })
)

/* ================= INVENTORY MOVEMENTS ================= */
export const inventoryMovementsRelations = relations(
  inventoryMovements,
  ({ one }) => ({
    warehouse: one(warehouses, {
      fields: [inventoryMovements.warehouseId],
      references: [warehouses.id],
    }),
    product: one(products, {
      fields: [inventoryMovements.productId],
      references: [products.id],
    }),
    variant: one(productVariants, {
      fields: [inventoryMovements.variantId],
      references: [productVariants.id],
    }),
    actor: one(users, {
      fields: [inventoryMovements.actorId],
      references: [users.id],
    }),
  })
)

/* ================= INVENTORY RECEIPTS / COUNTS ================= */
export const inventoryReceiptsRelations = relations(
  inventoryReceipts,
  ({ one }) => ({
    warehouse: one(warehouses, {
      fields: [inventoryReceipts.warehouseId],
      references: [warehouses.id],
    }),
    product: one(products, {
      fields: [inventoryReceipts.productId],
      references: [products.id],
    }),
    variant: one(productVariants, {
      fields: [inventoryReceipts.variantId],
      references: [productVariants.id],
    }),
  })
)

export const inventoryCountsRelations = relations(
  inventoryCounts,
  ({ many }) => ({
    items: many(inventoryCountItems),
  })
)

export const inventoryCountItemsRelations = relations(
  inventoryCountItems,
  ({ one }) => ({
    count: one(inventoryCounts, {
      fields: [inventoryCountItems.countId],
      references: [inventoryCounts.id],
    }),
    product: one(products, {
      fields: [inventoryCountItems.productId],
      references: [products.id],
    }),
    variant: one(productVariants, {
      fields: [inventoryCountItems.variantId],
      references: [productVariants.id],
    }),
  })
)

/* ================= FULFILLMENTS ================= */
export const fulfillmentsRelations = relations(
  fulfillments,
  ({ one, many }) => ({
    order: one(orders, {
      fields: [fulfillments.orderId],
      references: [orders.id],
    }),
    warehouse: one(warehouses, {
      fields: [fulfillments.warehouseId],
      references: [warehouses.id],
    }),
    assignedUser: one(users, {
      fields: [fulfillments.assignedUserId],
      references: [users.id],
    }),
    courier: one(users, {
      fields: [fulfillments.courierId],
      references: [users.id],
    }),
    history: many(fulfillmentHistory),
  })
)

export const fulfillmentHistoryRelations = relations(
  fulfillmentHistory,
  ({ one }) => ({
    fulfillment: one(fulfillments, {
      fields: [fulfillmentHistory.fulfillmentId],
      references: [fulfillments.id],
    }),
    actor: one(users, {
      fields: [fulfillmentHistory.actorId],
      references: [users.id],
    }),
  })
)