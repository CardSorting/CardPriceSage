import { 
  pgTable, 
  text, 
  serial, 
  integer, 
  boolean, 
  jsonb, 
  timestamp, 
  varchar,
  decimal,
  index
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  storeName: varchar("store_name").unique(), // Unique store name for sellers
  stripeConnectAccountId: varchar("stripe_connect_account_id"),
  stripeOnboardingComplete: boolean("stripe_onboarding_complete").default(false),
  stripeAccountStatus: varchar("stripe_account_status").default("inactive"), // inactive, pending, active
  // eBay integration fields
  ebayUserId: varchar("ebay_user_id"),
  ebayToken: text("ebay_token"), // Encrypted OAuth token
  ebayTokenExpiry: timestamp("ebay_token_expiry"),
  ebayRefreshToken: text("ebay_refresh_token"), // Encrypted refresh token
  ebayStoreEnabled: boolean("ebay_store_enabled").default(false),
  ebayStoreName: varchar("ebay_store_name"),
  ebayStoreUrl: varchar("ebay_store_url"),
  ebayAutoSync: boolean("ebay_auto_sync").default(false),
  ebayLastSync: timestamp("ebay_last_sync"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Product categories for better organization
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Card sets for organizing cards by expansion/series
export const cardSets = pgTable("card_sets", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  game: varchar("game", { length: 50 }).notNull(), // Pokemon, MTG, Yu-Gi-Oh, etc.
  releaseDate: timestamp("release_date"),
  totalCards: integer("total_cards"),
  categoryId: integer("category_id").references(() => categories.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Enhanced card analyses with user association and image storage
export const cardAnalyses = pgTable("card_analyses", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  fileName: text("file_name").notNull(),
  originalImage: text("original_image"), // Base64 encoded image data
  imageMimeType: varchar("image_mime_type", { length: 50 }),
  imageSize: integer("image_size"), // Size in bytes
  cardName: text("card_name"),
  cardSetId: integer("card_set_id").references(() => cardSets.id),
  cardNumber: text("card_number"),
  rarity: text("rarity"),
  year: text("year"),
  condition: text("condition"),
  game: text("game"),
  language: text("language"),
  currentPrice: integer("current_price"), // in cents
  priceRange: jsonb("price_range").$type<{ low: number; high: number }>(),
  confidence: integer("confidence"), // percentage
  priceSources: jsonb("price_sources").$type<Array<{
    platform: string;
    price: number;
    date: string;
    condition: string;
    url?: string;
  }>>(),
  analysisData: jsonb("analysis_data").$type<{
    claudeResponse: string;
    searchResults: any[];
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Collections for organizing user cards
export const collections = pgTable("collections", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  isDefault: boolean("is_default").default(false),
  visibility: varchar("visibility", { length: 20 }).notNull().default("private"), // private, public, friends
  metadata: jsonb("metadata").notNull().default({}), // totalCards, totalValue, tags, etc.
  cards: jsonb("cards").notNull().default([]), // Array of collection cards
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// User card inventory with quantities, descriptions, and image references
export const userCards = pgTable("user_cards", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  collectionId: integer("collection_id").references(() => collections.id),
  analysisId: integer("analysis_id").references(() => cardAnalyses.id),
  cardName: varchar("card_name", { length: 200 }).notNull(),
  cardSetId: integer("card_set_id").references(() => cardSets.id),
  cardNumber: varchar("card_number", { length: 200 }),
  condition: varchar("condition", { length: 50 }),
  quantity: integer("quantity").notNull().default(1),
  description: text("description"),
  personalNotes: text("personal_notes"),
  acquiredDate: timestamp("acquired_date").defaultNow(),
  estimatedValue: integer("estimated_value"), // in cents
  salePrice: integer("sale_price"), // in cents - price when listed for sale
  forTrade: boolean("for_trade").default(false),
  forSale: boolean("for_sale").default(false),
  cardImage: text("card_image"), // Base64 encoded image from analysis
  game: varchar("game", { length: 100 }),
  setName: varchar("set_name", { length: 200 }),
  rarity: varchar("rarity", { length: 100 }),
  // eBay synchronization fields
  ebayListingId: varchar("ebay_listing_id"), // eBay item ID when synced
  ebayListingUrl: varchar("ebay_listing_url"),
  ebayPrice: integer("ebay_price"), // in cents - eBay listing price
  ebayQuantity: integer("ebay_quantity"), // quantity on eBay
  ebayStatus: varchar("ebay_status", { length: 50 }), // active, ended, sold, etc.
  ebayLastSync: timestamp("ebay_last_sync"),
  ebayAutoSync: boolean("ebay_auto_sync").default(false),
  ebayError: text("ebay_error"), // Last sync error if any
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => {
  return {
    userIdIdx: index("user_cards_user_id_idx").on(table.userId),
    forSaleIdx: index("user_cards_for_sale_idx").on(table.forSale),
    gameIdx: index("user_cards_game_idx").on(table.game),
    cardNameIdx: index("user_cards_card_name_idx").on(table.cardName),
    createdAtIdx: index("user_cards_created_at_idx").on(table.createdAt),
    ebayListingIdx: index("user_cards_ebay_listing_idx").on(table.ebayListingId),
    // Composite index for marketplace queries
    marketplaceIdx: index("user_cards_marketplace_idx").on(table.forSale, table.createdAt),
  };
});

// Track purchases for review verification and order management
export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  buyerId: varchar("buyer_id").notNull().references(() => users.id),
  sellerId: varchar("seller_id").notNull().references(() => users.id),
  cardId: integer("card_id").notNull().references(() => userCards.id),
  purchasePrice: integer("purchase_price").notNull(), // in cents
  quantity: integer("quantity").notNull().default(1),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // pending, confirmed, shipped, delivered, cancelled, refunded
  paymentStatus: varchar("payment_status", { length: 50 }).notNull().default("pending"), // pending, completed, failed, refunded
  transactionId: varchar("transaction_id", { length: 100 }),
  trackingNumber: varchar("tracking_number", { length: 100 }),
  shippingAddress: jsonb("shipping_address").$type<{
    name: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  }>(),
  estimatedDelivery: timestamp("estimated_delivery"),
  deliveredAt: timestamp("delivered_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Reviews for marketplace cards
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  cardId: integer("card_id").notNull().references(() => userCards.id),
  reviewerId: varchar("reviewer_id").notNull().references(() => users.id),
  sellerId: varchar("seller_id").notNull().references(() => users.id),
  purchaseId: integer("purchase_id").references(() => purchases.id), // Link to purchase for verification
  rating: integer("rating").notNull(), // 1-5 stars
  title: varchar("title", { length: 200 }),
  comment: text("comment"),
  purchaseVerified: boolean("purchase_verified").default(false),
  helpful: integer("helpful").default(0), // helpful votes count
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Shopping cart items
export const cartItems = pgTable("cart_items", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  cardId: integer("card_id").notNull().references(() => userCards.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Merchant balances for tracking seller earnings
export const merchantBalances = pgTable("merchant_balances", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().unique().references(() => users.id),
  availableBalance: decimal("available_balance", { precision: 10, scale: 2 }).notNull().default("0.00"), // Available for payout
  pendingBalance: decimal("pending_balance", { precision: 10, scale: 2 }).notNull().default("0.00"), // Awaiting order completion
  totalEarnings: decimal("total_earnings", { precision: 10, scale: 2 }).notNull().default("0.00"), // Lifetime earnings
  totalPayouts: decimal("total_payouts", { precision: 10, scale: 2 }).notNull().default("0.00"), // Total withdrawn
  lastPayoutAt: timestamp("last_payout_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Balance transactions for tracking all balance changes
export const balanceTransactions = pgTable("balance_transactions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: varchar("type", { length: 20 }).notNull(), // 'sale', 'payout', 'refund', 'fee', 'adjustment'
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("completed"), // 'pending', 'completed', 'failed'
  description: text("description").notNull(),
  referenceId: varchar("reference_id"), // Purchase ID, payout ID, etc.
  referenceType: varchar("reference_type", { length: 20 }), // 'purchase', 'payout', 'refund'
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Payout requests for when merchants want to withdraw funds
export const payoutRequests = pgTable("payout_requests", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // 'pending', 'processing', 'completed', 'failed', 'cancelled'
  payoutMethod: varchar("payout_method", { length: 20 }).notNull(), // 'bank_transfer', 'paypal', 'stripe'
  payoutDetails: jsonb("payout_details").notNull(), // Bank details, PayPal email, etc.
  processedAt: timestamp("processed_at"),
  failureReason: text("failure_reason"),
  externalTransactionId: varchar("external_transaction_id"), // From payment processor
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// eBay synchronization logs for tracking sync history and errors
export const ebaySyncLogs = pgTable("ebay_sync_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  cardId: integer("card_id").references(() => userCards.id),
  action: varchar("action", { length: 50 }).notNull(), // 'create', 'update', 'delete', 'sync_all'
  status: varchar("status", { length: 20 }).notNull(), // 'success', 'failed', 'pending'
  ebayListingId: varchar("ebay_listing_id"),
  requestData: jsonb("request_data"), // Data sent to eBay
  responseData: jsonb("response_data"), // Response from eBay
  errorMessage: text("error_message"),
  processingTime: integer("processing_time"), // milliseconds
  retryCount: integer("retry_count").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// eBay categories mapping for better listing categorization
export const ebayCategories = pgTable("ebay_categories", {
  id: serial("id").primaryKey(),
  ebayId: varchar("ebay_id", { length: 20 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  parentId: varchar("parent_id", { length: 20 }),
  level: integer("level").notNull(),
  leafCategory: boolean("leaf_category").default(false),
  gameType: varchar("game_type", { length: 50 }), // Pokemon, MTG, etc.
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// eBay marketplace account deletion notifications for GDPR compliance
export const ebayDeletionNotifications = pgTable("ebay_deletion_notifications", {
  id: serial("id").primaryKey(),
  notificationId: varchar("notification_id", { length: 100 }).notNull().unique(),
  ebayUserId: varchar("ebay_user_id", { length: 50 }).notNull(),
  ebayUsername: varchar("ebay_username", { length: 100 }).notNull(),
  eiasToken: text("eias_token").notNull(),
  eventDate: timestamp("event_date").notNull(),
  publishDate: timestamp("publish_date").notNull(),
  publishAttemptCount: integer("publish_attempt_count").notNull(),
  processed: boolean("processed").default(false),
  processedAt: timestamp("processed_at"),
  deletedUserId: varchar("deleted_user_id"), // Local user ID that was deleted
  processingError: text("processing_error"),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// eBay webhook configuration for managing notification endpoints
export const ebayWebhookConfig = pgTable("ebay_webhook_config", {
  id: serial("id").primaryKey(),
  appId: varchar("app_id", { length: 100 }).notNull(),
  endpointUrl: text("endpoint_url").notNull(),
  verificationToken: varchar("verification_token", { length: 80 }).notNull(),
  alertEmail: varchar("alert_email", { length: 255 }).notNull(),
  isActive: boolean("is_active").default(true),
  lastChallengeAt: timestamp("last_challenge_at"),
  challengeResponse: text("challenge_response"),
  subscriptionStatus: varchar("subscription_status", { length: 20 }).default("pending"), // pending, active, failed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Define relations between tables
export const usersRelations = relations(users, ({ one, many }) => ({
  cardAnalyses: many(cardAnalyses),
  userCards: many(userCards),
  collections: many(collections),
  reviewsGiven: many(reviews, { relationName: "reviewer" }),
  reviewsReceived: many(reviews, { relationName: "seller" }),
  purchasesMade: many(purchases, { relationName: "buyer" }),
  purchasesReceived: many(purchases, { relationName: "seller" }),
  merchantBalance: one(merchantBalances),
  balanceTransactions: many(balanceTransactions),
  payoutRequests: many(payoutRequests),
  ebaySyncLogs: many(ebaySyncLogs),
}));

export const collectionsRelations = relations(collections, ({ one, many }) => ({
  user: one(users, {
    fields: [collections.userId],
    references: [users.id],
  }),
  userCards: many(userCards),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  cardSets: many(cardSets),
}));

export const cardSetsRelations = relations(cardSets, ({ one, many }) => ({
  category: one(categories, {
    fields: [cardSets.categoryId],
    references: [categories.id],
  }),
  cardAnalyses: many(cardAnalyses),
  userCards: many(userCards),
}));

export const cardAnalysesRelations = relations(cardAnalyses, ({ one, many }) => ({
  user: one(users, {
    fields: [cardAnalyses.userId],
    references: [users.id],
  }),
  cardSet: one(cardSets, {
    fields: [cardAnalyses.cardSetId],
    references: [cardSets.id],
  }),
  userCards: many(userCards),
}));

export const userCardsRelations = relations(userCards, ({ one, many }) => ({
  user: one(users, {
    fields: [userCards.userId],
    references: [users.id],
  }),
  analysis: one(cardAnalyses, {
    fields: [userCards.analysisId],
    references: [cardAnalyses.id],
  }),
  cardSet: one(cardSets, {
    fields: [userCards.cardSetId],
    references: [cardSets.id],
  }),
  reviews: many(reviews),
}));

export const purchasesRelations = relations(purchases, ({ one }) => ({
  buyer: one(users, {
    fields: [purchases.buyerId],
    references: [users.id],
    relationName: "buyer",
  }),
  seller: one(users, {
    fields: [purchases.sellerId],
    references: [users.id],
    relationName: "seller",
  }),
  card: one(userCards, {
    fields: [purchases.cardId],
    references: [userCards.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  card: one(userCards, {
    fields: [reviews.cardId],
    references: [userCards.id],
  }),
  reviewer: one(users, {
    fields: [reviews.reviewerId],
    references: [users.id],
    relationName: "reviewer",
  }),
  seller: one(users, {
    fields: [reviews.sellerId],
    references: [users.id],
    relationName: "seller",
  }),
  purchase: one(purchases, {
    fields: [reviews.purchaseId],
    references: [purchases.id],
  }),
}));

export const merchantBalancesRelations = relations(merchantBalances, ({ one, many }) => ({
  user: one(users, {
    fields: [merchantBalances.userId],
    references: [users.id],
  }),
}));

export const balanceTransactionsRelations = relations(balanceTransactions, ({ one }) => ({
  user: one(users, {
    fields: [balanceTransactions.userId],
    references: [users.id],
  }),
}));

export const payoutRequestsRelations = relations(payoutRequests, ({ one }) => ({
  user: one(users, {
    fields: [payoutRequests.userId],
    references: [users.id],
  }),
}));

export const ebaySyncLogsRelations = relations(ebaySyncLogs, ({ one }) => ({
  user: one(users, {
    fields: [ebaySyncLogs.userId],
    references: [users.id],
  }),
  card: one(userCards, {
    fields: [ebaySyncLogs.cardId],
    references: [userCards.id],
  }),
}));

// Insert schemas
export const insertCardAnalysisSchema = createInsertSchema(cardAnalyses).omit({
  id: true,
  createdAt: true,
});

export const insertUserCardSchema = createInsertSchema(userCards).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
  createdAt: true,
});

export const insertCardSetSchema = createInsertSchema(cardSets).omit({
  id: true,
  createdAt: true,
});

export const insertPurchaseSchema = createInsertSchema(purchases).omit({
  id: true,
  createdAt: true,
});

export const insertReviewSchema = createInsertSchema(reviews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCartItemSchema = createInsertSchema(cartItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMerchantBalanceSchema = createInsertSchema(merchantBalances).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBalanceTransactionSchema = createInsertSchema(balanceTransactions).omit({
  id: true,
  createdAt: true,
});

export const insertPayoutRequestSchema = createInsertSchema(payoutRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEbaySyncLogSchema = createInsertSchema(ebaySyncLogs).omit({
  id: true,
  createdAt: true,
});

export const insertEbayCategorySchema = createInsertSchema(ebayCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEbayDeletionNotificationSchema = createInsertSchema(ebayDeletionNotifications).omit({
  id: true,
  createdAt: true,
});

export const insertEbayWebhookConfigSchema = createInsertSchema(ebayWebhookConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Type definitions
export type User = typeof users.$inferSelect;
export type UpsertUser = typeof users.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type CardSet = typeof cardSets.$inferSelect;
export type InsertCardSet = z.infer<typeof insertCardSetSchema>;
export type CardAnalysis = typeof cardAnalyses.$inferSelect;
export type InsertCardAnalysis = z.infer<typeof insertCardAnalysisSchema>;
export type UserCard = typeof userCards.$inferSelect;
export type InsertUserCard = z.infer<typeof insertUserCardSchema>;
export type Purchase = typeof purchases.$inferSelect;
export type InsertPurchase = z.infer<typeof insertPurchaseSchema>;

// Extended Purchase type with card details for seller order management
export type PurchaseWithCardDetails = Purchase & {
  cardName: string | null;
  setName: string | null;
  game: string | null;
  condition: string | null;
  cardImage: string | null;
};
export type Review = typeof reviews.$inferSelect;
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type CartItem = typeof cartItems.$inferSelect;
export type InsertCartItem = z.infer<typeof insertCartItemSchema>;
export type MerchantBalance = typeof merchantBalances.$inferSelect;
export type InsertMerchantBalance = z.infer<typeof insertMerchantBalanceSchema>;
export type BalanceTransaction = typeof balanceTransactions.$inferSelect;
export type InsertBalanceTransaction = z.infer<typeof insertBalanceTransactionSchema>;
export type PayoutRequest = typeof payoutRequests.$inferSelect;
export type InsertPayoutRequest = z.infer<typeof insertPayoutRequestSchema>;
export type EbaySyncLog = typeof ebaySyncLogs.$inferSelect;
export type InsertEbaySyncLog = z.infer<typeof insertEbaySyncLogSchema>;
export type EbayCategory = typeof ebayCategories.$inferSelect;
export type InsertEbayCategory = z.infer<typeof insertEbayCategorySchema>;
export type EbayDeletionNotification = typeof ebayDeletionNotifications.$inferSelect;
export type InsertEbayDeletionNotification = z.infer<typeof insertEbayDeletionNotificationSchema>;
export type EbayWebhookConfig = typeof ebayWebhookConfig.$inferSelect;
export type InsertEbayWebhookConfig = z.infer<typeof insertEbayWebhookConfigSchema>;

// API response types
export const cardIdentificationSchema = z.object({
  name: z.string(),
  set: z.string(),
  number: z.string().optional(),
  rarity: z.string().optional(),
  year: z.string().optional(),
  condition: z.string().optional(),
  game: z.string().optional(),
  language: z.string().optional(),
});

export const priceDataSchema = z.object({
  current: z.number(),
  range: z.object({
    low: z.number(),
    high: z.number(),
  }),
  confidence: z.number(),
  sources: z.array(z.object({
    platform: z.string(),
    price: z.number(),
    date: z.string(),
    condition: z.string(),
    url: z.string().optional(),
  })),
});

export const analysisResponseSchema = z.object({
  card: cardIdentificationSchema,
  pricing: priceDataSchema,
  analysisId: z.number(),
});

export type CardIdentification = z.infer<typeof cardIdentificationSchema>;
export type PriceData = z.infer<typeof priceDataSchema>;
export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;
