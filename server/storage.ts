import { 
  users, 
  cardAnalyses, 
  userCards, 
  categories, 
  cardSets,
  reviews,
  purchases,
  cartItems,
  merchantBalances,
  balanceTransactions,
  payoutRequests,
  ebaySyncLogs,
  ebayCategories,
  ebayDeletionNotifications,
  ebayWebhookConfig,
  collections,
  type User,
  type UpsertUser,
  type CardAnalysis, 
  type InsertCardAnalysis,
  type UserCard,
  type InsertUserCard,
  type Category,
  type InsertCategory,
  type CardSet,
  type InsertCardSet,
  type Review,
  type InsertReview,
  type Purchase,
  type InsertPurchase,
  type MerchantBalance,
  type InsertMerchantBalance,
  type BalanceTransaction,
  type InsertBalanceTransaction,
  type PayoutRequest,
  type InsertPayoutRequest,
  type EbaySyncLog,
  type InsertEbaySyncLog,
  type EbayCategory,
  type InsertEbayCategory,
  type EbayDeletionNotification,
  type InsertEbayDeletionNotification,
  type EbayWebhookConfig,
  type InsertEbayWebhookConfig
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, avg, count, sql } from "drizzle-orm";
import { CacheManager } from "./infrastructure/CacheManager";
import { ProductionCache } from "./infrastructure/ProductionCache";
import NodeCache from "node-cache";

export interface IStorage {
  // User operations for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserStripeInfo(userId: string, stripeAccountId: string, onboardingComplete: boolean, accountStatus: string): Promise<User>;
  updateUserStoreName(userId: string, storeName: string): Promise<User>;
  checkStoreNameAvailability(storeName: string, excludeUserId?: string): Promise<boolean>;
  
  // Card analysis operations
  getCardAnalysis(id: number): Promise<CardAnalysis | undefined>;
  createCardAnalysis(analysis: InsertCardAnalysis): Promise<CardAnalysis>;
  getRecentAnalyses(limit?: number): Promise<CardAnalysis[]>;
  getUserAnalyses(userId: string, limit?: number): Promise<CardAnalysis[]>;
  
  // Card inventory operations
  getUserCards(userId: string): Promise<UserCard[]>;
  getUserCardsWithImages(userId: string): Promise<UserCard[]>;
  getAllMarketplaceCards(): Promise<UserCard[]>;
  getMarketplaceListedCards(): Promise<UserCard[]>;
  getMarketplaceCard(cardId: number): Promise<UserCard | undefined>;
  addUserCard(card: InsertUserCard): Promise<UserCard>;
  updateUserCard(id: number, updates: Partial<InsertUserCard>): Promise<UserCard>;
  deleteUserCard(id: number, userId: string): Promise<boolean>;
  getCardImage(cardId: number): Promise<string | null>;
  
  // Category operations
  getCategories(): Promise<Category[]>;
  createCategory(category: InsertCategory): Promise<Category>;
  
  // Card set operations
  getCardSets(categoryId?: number): Promise<CardSet[]>;
  findOrCreateCardSet(name: string, game: string, categoryId?: number): Promise<CardSet>;
  
  // Purchase operations
  createPurchase(purchase: InsertPurchase): Promise<Purchase>;
  getUserPurchases(userId: string): Promise<Purchase[]>;
  getBuyerOrders(buyerId: string, status?: string): Promise<Purchase[]>;
  getSellerOrders(sellerId: string, status?: string): Promise<Purchase[]>;
  updatePurchaseStatus(purchaseId: number, status: string, updates?: Partial<InsertPurchase>): Promise<Purchase>;
  verifyUserPurchased(userId: string, cardId: number): Promise<boolean>;
  getPurchase(buyerId: string, cardId: number): Promise<Purchase | undefined>;
  getPurchaseById(purchaseId: number): Promise<Purchase | undefined>;
  
  // Review operations
  getCardReviews(cardId: number): Promise<Review[]>;
  createReview(review: InsertReview): Promise<Review>;
  getCardRating(cardId: number): Promise<{ averageRating: number; totalReviews: number }>;
  getUserReviews(userId: string, limit?: number): Promise<Review[]>;
  
  // Seller operations
  getSellerInfo(sellerId: string): Promise<{ 
    user: User; 
    totalCards: number; 
    totalSales: number; 
    rating: number; 
    reviewCount: number; 
  } | undefined>;
  getSellerInfoByStoreName(storeName: string): Promise<{ 
    user: User; 
    totalCards: number; 
    totalSales: number; 
    rating: number; 
    reviewCount: number; 
  } | undefined>;
  getSellerCards(sellerId: string): Promise<UserCard[]>;

  // Cart operations
  getCart(userId: string): Promise<{
    items: Array<{
      id: number;
      cardId: number;
      cardName: string;
      setName: string;
      game: string;
      condition: string;
      price: number;
      quantity: number;
      cardImage?: string;
      sellerId: string;
      sellerName: string;
    }>;
    total: number;
    itemCount: number;
  }>;
  addToCart(userId: string, cardId: number, quantity: number): Promise<any>;
  updateCartItem(userId: string, itemId: number, quantity: number): Promise<any>;
  removeFromCart(userId: string, itemId: number): Promise<void>;
  clearCart(userId: string): Promise<void>;

  // Merchant balance operations
  getMerchantBalance(userId: string): Promise<MerchantBalance>;
  updateMerchantBalance(userId: string, updates: Partial<InsertMerchantBalance>): Promise<MerchantBalance>;
  recordBalanceTransaction(transaction: InsertBalanceTransaction): Promise<BalanceTransaction>;
  getBalanceTransactions(userId: string, limit?: number): Promise<BalanceTransaction[]>;
  processPaymentForPurchase(purchase: Purchase): Promise<void>;
  
  // Payout operations
  createPayoutRequest(payout: InsertPayoutRequest): Promise<PayoutRequest>;
  getPayoutRequests(userId: string, status?: string): Promise<PayoutRequest[]>;
  getAllPayoutRequests(status?: string): Promise<PayoutRequest[]>;
  updatePayoutRequest(payoutId: number, updates: Partial<InsertPayoutRequest>): Promise<PayoutRequest>;
  processPayoutRequest(payoutId: number): Promise<PayoutRequest>;

  // eBay integration operations
  updateUserEbayInfo(userId: string, ebayData: {
    ebayUserId?: string;
    ebayToken?: string;
    ebayTokenExpiry?: Date;
    ebayRefreshToken?: string;
    ebayStoreEnabled?: boolean;
    ebayStoreName?: string;
    ebayStoreUrl?: string;
    ebayAutoSync?: boolean;
    ebayLastSync?: Date;
  }): Promise<User>;
  getUserEbayInfo(userId: string): Promise<{
    ebayUserId: string | null;
    ebayStoreEnabled: boolean;
    ebayStoreName: string | null;
    ebayStoreUrl: string | null;
    ebayAutoSync: boolean;
    ebayLastSync: Date | null;
    tokenExpiry: Date | null;
  } | null>;
  updateCardEbaySync(cardId: number, ebayData: {
    ebayListingId?: string;
    ebayListingUrl?: string;
    ebayPrice?: number;
    ebayQuantity?: number;
    ebayStatus?: string;
    ebayLastSync?: Date;
    ebayAutoSync?: boolean;
    ebayError?: string;
  }): Promise<UserCard>;
  getCardsForEbaySync(userId: string, forSaleOnly?: boolean): Promise<UserCard[]>;
  createEbaySyncLog(log: InsertEbaySyncLog): Promise<EbaySyncLog>;
  getEbaySyncLogs(userId: string, limit?: number): Promise<EbaySyncLog[]>;
  getEbayCategories(gameType?: string): Promise<EbayCategory[]>;
  upsertEbayCategory(category: InsertEbayCategory): Promise<EbayCategory>;

  // eBay marketplace account deletion compliance operations
  createEbayDeletionNotification(notification: InsertEbayDeletionNotification): Promise<EbayDeletionNotification>;
  getEbayDeletionNotifications(processed?: boolean): Promise<EbayDeletionNotification[]>;
  markEbayDeletionNotificationProcessed(notificationId: string, deletedUserId?: string, error?: string): Promise<EbayDeletionNotification>;
  getUserByEbayUserId(ebayUserId: string): Promise<User | undefined>;
  deleteUserDataForEbayDeletion(userId: string): Promise<void>;
  
  // eBay webhook configuration operations
  getEbayWebhookConfig(): Promise<EbayWebhookConfig | undefined>;
  upsertEbayWebhookConfig(config: InsertEbayWebhookConfig): Promise<EbayWebhookConfig>;
  updateWebhookSubscriptionStatus(status: string, challengeResponse?: string): Promise<EbayWebhookConfig>;
}

export class DatabaseStorage implements IStorage {
  private cache: NodeCache;
  private cacheManager: CacheManager;
  private productionCache: ProductionCache;
  
  constructor() {
    // High-performance in-memory cache with intelligent TTL
    this.cache = new NodeCache({
      stdTTL: 300, // 5 minutes default
      checkperiod: 60, // Check for expired keys every 60 seconds
      useClones: false, // Disable cloning for better performance
      maxKeys: 1000, // Limit memory usage
    });
    
    this.cacheManager = CacheManager.getInstance();
    this.productionCache = ProductionCache.getInstance();
  }
  // User operations for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    const allUsers = await db.select().from(users);
    return allUsers;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserStripeInfo(userId: string, stripeAccountId: string, onboardingComplete: boolean, accountStatus: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        stripeConnectAccountId: stripeAccountId,
        stripeOnboardingComplete: onboardingComplete,
        stripeAccountStatus: accountStatus,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!user) {
      throw new Error('User not found');
    }
    
    return user;
  }

  async updateUserStoreName(userId: string, storeName: string): Promise<User> {
    // First check if store name is available
    const isAvailable = await this.checkStoreNameAvailability(storeName, userId);
    if (!isAvailable) {
      throw new Error('Store name is already taken');
    }

    try {
      const [user] = await db
        .update(users)
        .set({
          storeName: storeName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      if (!user) {
        throw new Error('User not found');
      }
      
      return user;
    } catch (error: any) {
      // Handle PostgreSQL unique constraint violation
      if (error.code === '23505' && error.constraint === 'users_store_name_unique') {
        throw new Error('Store name is already taken');
      }
      throw error;
    }
  }

  async checkStoreNameAvailability(storeName: string, excludeUserId?: string): Promise<boolean> {
    const query = db.select().from(users).where(eq(users.storeName, storeName));
    
    if (excludeUserId) {
      // If we're excluding a user (for updates), check if any OTHER user has this store name
      const [existingUser] = await db.select().from(users).where(
        and(
          eq(users.storeName, storeName),
          sql`${users.id} != ${excludeUserId}`
        )
      );
      return !existingUser;
    } else {
      // For new store names, just check if anyone has it
      const [existingUser] = await query;
      return !existingUser;
    }
  }

  // Card analysis operations
  async getCardAnalysis(id: number): Promise<CardAnalysis | undefined> {
    const [analysis] = await db.select().from(cardAnalyses).where(eq(cardAnalyses.id, id));
    return analysis;
  }

  async createCardAnalysis(insertAnalysis: InsertCardAnalysis): Promise<CardAnalysis> {
    const [analysis] = await db
      .insert(cardAnalyses)
      .values(insertAnalysis)
      .returning();
    return analysis;
  }

  async getRecentAnalyses(limit: number = 10): Promise<CardAnalysis[]> {
    const analyses = await db
      .select()
      .from(cardAnalyses)
      .orderBy(desc(cardAnalyses.createdAt))
      .limit(limit);
    return analyses;
  }

  async getUserAnalyses(userId: string, limit: number = 10): Promise<CardAnalysis[]> {
    const analyses = await db
      .select()
      .from(cardAnalyses)
      .where(eq(cardAnalyses.userId, userId))
      .orderBy(desc(cardAnalyses.createdAt))
      .limit(limit);
    return analyses;
  }

  // Card inventory operations
  async getUserCards(userId: string): Promise<UserCard[]> {
    const cards = await db
      .select()
      .from(userCards)
      .where(eq(userCards.userId, userId))
      .orderBy(desc(userCards.createdAt));
    
    // Transform cards to indicate image presence without including large Base64 data
    return cards.map(card => ({
      ...card,
      cardImage: card.cardImage ? 'has_image' : null
    }));
  }

  async getUserCardsWithImages(userId: string): Promise<UserCard[]> {
    return this.cacheManager.getOrSet(
      'user',
      `user_cards:${userId}`,
      async () => {
        // Ultra-fast query selecting essential fields only
        const cards = await db
          .select({
            id: userCards.id,
            userId: userCards.userId,
            cardName: userCards.cardName,
            setName: userCards.setName,
            game: userCards.game,
            condition: userCards.condition,
            quantity: userCards.quantity,
            estimatedValue: userCards.estimatedValue,
            forSale: userCards.forSale,
            salePrice: userCards.salePrice,
            rarity: userCards.rarity,
            cardImage: userCards.cardImage,
            createdAt: userCards.createdAt,
            updatedAt: userCards.updatedAt
          })
          .from(userCards)
          .where(eq(userCards.userId, userId))
          .orderBy(desc(userCards.createdAt))
          .limit(100); // Limit for performance

        // Optimize image handling
        return cards.map(card => ({
          ...card,
          cardImage: card.cardImage ? 'has_image' : null
        })) as UserCard[];
      },
      180000 // 3 minute cache for user cards
    );
  }

  async getAllMarketplaceCards(): Promise<UserCard[]> {
    return this.cacheManager.getOrSet(
      'query',
      'marketplace:all_cards',
      async () => {
        const cards = await db
          .select()
          .from(userCards)
          .orderBy(desc(userCards.createdAt))
          .limit(100); // Limit for performance
        
        // Transform cards to indicate image presence without including large Base64 data
        return cards.map(card => ({
          ...card,
          cardImage: card.cardImage ? 'has_image' : null
        }));
      },
      120000 // 2 minute cache for marketplace listings
    );
  }

  async getMarketplaceListedCards(): Promise<UserCard[]> {
    console.log('Querying database directly for marketplace cards (cache disabled)...');

    // Direct database query without caching to avoid encoding issues
    const results = await db
      .select({
        id: userCards.id,
        userId: userCards.userId,
        cardName: userCards.cardName,
        setName: userCards.setName,
        game: userCards.game,
        condition: userCards.condition,
        quantity: userCards.quantity,
        estimatedValue: userCards.estimatedValue,
        salePrice: userCards.salePrice,
        rarity: userCards.rarity,
        cardImage: userCards.cardImage,
        forSale: userCards.forSale,
        createdAt: userCards.createdAt
      })
      .from(userCards)
      .where(eq(userCards.forSale, true))
      .orderBy(desc(userCards.createdAt))
      .limit(30);

    console.log(`Database query returned ${results.length} marketplace cards`);

    // Simple processing without complex image handling
    const optimizedResults = results.map(card => ({
      ...card,
      cardImage: card.cardImage ? 'has_image' : null
    })) as UserCard[];
    
    return optimizedResults;
  }

  async getMarketplaceCard(cardId: number): Promise<UserCard | undefined> {
    const cacheKey = `marketplace:card:${cardId}`;
    
    // Try Redis cache first for production performance
    const cached = await this.productionCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const [card] = await db
      .select()
      .from(userCards)
      .where(and(eq(userCards.id, cardId), eq(userCards.forSale, true)))
      .limit(1);

    if (card) {
      const optimizedCard = {
        ...card,
        cardImage: card.cardImage ? 'has_image' : null
      } as UserCard;
      
      // Cache in Redis for 10 minutes
      await this.productionCache.set(cacheKey, optimizedCard, 600);
      return optimizedCard;
    }
    
    return undefined;
  }

  async addUserCard(card: InsertUserCard): Promise<UserCard> {
    const [newCard] = await db
      .insert(userCards)
      .values(card)
      .returning();
    return newCard;
  }

  async updateUserCard(id: number, updates: Partial<InsertUserCard>): Promise<UserCard> {
    const [updatedCard] = await db
      .update(userCards)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userCards.id, id))
      .returning();
    return updatedCard;
  }

  async deleteUserCard(id: number, userId: string): Promise<boolean> {
    const result = await db
      .delete(userCards)
      .where(and(eq(userCards.id, id), eq(userCards.userId, userId)));
    return (result.rowCount || 0) > 0;
  }

  async getCardImage(cardId: number): Promise<string | null> {
    return this.cacheManager.getOrSet(
      'result',
      `card_image:${cardId}`,
      async () => {
        // Ultra-fast single query for image data
        const [userCard] = await db
          .select({ cardImage: userCards.cardImage })
          .from(userCards)
          .where(eq(userCards.id, cardId))
          .limit(1);
        
        if (userCard?.cardImage) {
          return userCard.cardImage;
        }
        
        // Fallback to cardAnalyses table for original image
        const [analysis] = await db
          .select({ originalImage: cardAnalyses.originalImage })
          .from(cardAnalyses)
          .where(eq(cardAnalyses.id, cardId))
          .limit(1);

        return analysis?.originalImage || null;
      },
      1800000 // 30 minute aggressive cache for images
    );
  }

  // Category operations
  async getCategories(): Promise<Category[]> {
    const categoryList = await db
      .select()
      .from(categories)
      .orderBy(categories.name);
    return categoryList;
  }

  async createCategory(category: InsertCategory): Promise<Category> {
    const [newCategory] = await db
      .insert(categories)
      .values(category)
      .returning();
    return newCategory;
  }

  // Card set operations
  async getCardSets(categoryId?: number): Promise<CardSet[]> {
    const query = db.select().from(cardSets);
    if (categoryId) {
      return await query.where(eq(cardSets.categoryId, categoryId));
    }
    return await query.orderBy(cardSets.name);
  }

  async findOrCreateCardSet(name: string, game: string, categoryId?: number): Promise<CardSet> {
    const [existingSet] = await db
      .select()
      .from(cardSets)
      .where(and(eq(cardSets.name, name), eq(cardSets.game, game)));

    if (existingSet) {
      return existingSet;
    }

    const [newSet] = await db
      .insert(cardSets)
      .values({ name, game, categoryId })
      .returning();
    return newSet;
  }

  // Purchase operations
  async createPurchase(purchase: InsertPurchase): Promise<Purchase> {
    const [newPurchase] = await db
      .insert(purchases)
      .values(purchase)
      .returning();
    return newPurchase;
  }

  async getUserPurchases(userId: string): Promise<Purchase[]> {
    return await db
      .select()
      .from(purchases)
      .where(eq(purchases.buyerId, userId))
      .orderBy(desc(purchases.createdAt));
  }

  async getBuyerOrders(buyerId: string, status?: string): Promise<Purchase[]> {
    const conditions = [eq(purchases.buyerId, buyerId)];
    if (status) {
      conditions.push(eq(purchases.status, status));
    }
    
    return await db
      .select()
      .from(purchases)
      .where(and(...conditions))
      .orderBy(desc(purchases.createdAt));
  }

  async getSellerOrders(sellerId: string, status?: string): Promise<Purchase[]> {
    const conditions = [eq(purchases.sellerId, sellerId)];
    if (status) {
      conditions.push(eq(purchases.status, status));
    }
    
    return await db
      .select({
        id: purchases.id,
        buyerId: purchases.buyerId,
        sellerId: purchases.sellerId,
        cardId: purchases.cardId,
        purchasePrice: purchases.purchasePrice,
        quantity: purchases.quantity,
        status: purchases.status,
        paymentStatus: purchases.paymentStatus,
        transactionId: purchases.transactionId,
        trackingNumber: purchases.trackingNumber,
        shippingAddress: purchases.shippingAddress,
        estimatedDelivery: purchases.estimatedDelivery,
        notes: purchases.notes,
        createdAt: purchases.createdAt,
        updatedAt: purchases.updatedAt,
        deliveredAt: purchases.deliveredAt,
        // Include card details for packing lists
        cardName: userCards.cardName,
        setName: userCards.setName,
        game: userCards.game,
        condition: userCards.condition,
        cardImage: userCards.cardImage,
      })
      .from(purchases)
      .leftJoin(userCards, eq(purchases.cardId, userCards.id))
      .where(and(...conditions))
      .orderBy(desc(purchases.createdAt));
  }

  async updatePurchaseStatus(purchaseId: number, status: string, updates?: Partial<InsertPurchase>): Promise<Purchase> {
    // Handle shipping address type casting
    const updateData: any = { status };
    if (updates) {
      Object.keys(updates).forEach(key => {
        if (key === 'shippingAddress' && updates[key as keyof InsertPurchase]) {
          const address = updates[key as keyof InsertPurchase] as any;
          updateData[key] = {
            name: address.name,
            address1: address.address1,
            address2: address.address2 || undefined,
            city: address.city,
            state: address.state,
            zipCode: address.zipCode,
            country: address.country
          };
        } else {
          updateData[key] = updates[key as keyof InsertPurchase];
        }
      });
    }

    const [updatedPurchase] = await db
      .update(purchases)
      .set(updateData)
      .where(eq(purchases.id, purchaseId))
      .returning();
    return updatedPurchase;
  }

  async verifyUserPurchased(userId: string, cardId: number): Promise<boolean> {
    const [purchase] = await db
      .select({ id: purchases.id })
      .from(purchases)
      .where(and(
        eq(purchases.buyerId, userId),
        eq(purchases.cardId, cardId),
        or(
          eq(purchases.status, 'delivered'),
          eq(purchases.status, 'shipped'),
          eq(purchases.status, 'confirmed')
        )
      ))
      .limit(1);
    return !!purchase;
  }

  async getPurchase(buyerId: string, cardId: number): Promise<Purchase | undefined> {
    const [purchase] = await db
      .select()
      .from(purchases)
      .where(and(
        eq(purchases.buyerId, buyerId),
        eq(purchases.cardId, cardId)
      ))
      .limit(1);
    return purchase;
  }

  async getPurchaseById(purchaseId: number): Promise<Purchase | undefined> {
    const [purchase] = await db
      .select()
      .from(purchases)
      .where(eq(purchases.id, purchaseId));
    return purchase;
  }

  // Review operations
  async getCardReviews(cardId: number): Promise<any[]> {
    return await db
      .select({
        id: reviews.id,
        cardId: reviews.cardId,
        reviewerId: reviews.reviewerId,
        sellerId: reviews.sellerId,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        purchaseVerified: reviews.purchaseVerified,
        helpful: reviews.helpful,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
        reviewerFirstName: users.firstName,
        reviewerLastName: users.lastName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.reviewerId, users.id))
      .where(eq(reviews.cardId, cardId))
      .orderBy(desc(reviews.createdAt));
  }

  async createReview(review: InsertReview): Promise<Review> {
    const [newReview] = await db
      .insert(reviews)
      .values(review)
      .returning();
    return newReview;
  }

  async getCardRating(cardId: number): Promise<{ averageRating: number; totalReviews: number }> {
    const result = await db
      .select({
        averageRating: avg(reviews.rating),
        totalReviews: count(reviews.id),
      })
      .from(reviews)
      .where(eq(reviews.cardId, cardId));

    return {
      averageRating: result[0]?.averageRating ? Number(result[0].averageRating) : 0,
      totalReviews: result[0]?.totalReviews ? Number(result[0].totalReviews) : 0,
    };
  }

  async getUserReviews(userId: string, limit: number = 10): Promise<Review[]> {
    return await db
      .select()
      .from(reviews)
      .where(eq(reviews.reviewerId, userId))
      .orderBy(desc(reviews.createdAt))
      .limit(limit);
  }

  // Seller operations
  async getSellerInfo(sellerId: string): Promise<{ 
    user: User; 
    totalCards: number; 
    totalSales: number; 
    rating: number; 
    reviewCount: number; 
  } | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, sellerId));
    if (!user) return undefined;

    return this.getSellerInfoForUser(user);
  }

  async getSellerInfoByStoreName(storeName: string): Promise<{ 
    user: User; 
    totalCards: number; 
    totalSales: number; 
    rating: number; 
    reviewCount: number; 
  } | undefined> {
    const [user] = await db.select().from(users).where(eq(users.storeName, storeName));
    if (!user) return undefined;

    return this.getSellerInfoForUser(user);
  }

  private async getSellerInfoForUser(user: User): Promise<{
    user: User; 
    totalCards: number; 
    totalSales: number; 
    rating: number; 
    reviewCount: number; 
  }> {
    // Count total cards listed by this seller
    const totalCardsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(userCards)
      .where(eq(userCards.userId, user.id));

    // Count total sales - for now use 0 since we don't have sales tracking yet
    const totalSales = 0; // Will be replaced with actual sales tracking

    // Calculate seller rating from reviews where they are the seller
    const ratingData = await db
      .select({
        avgRating: sql<number>`coalesce(avg(${reviews.rating}), 0)`,
        count: sql<number>`count(*)`
      })
      .from(reviews)
      .where(eq(reviews.sellerId, user.id));

    const rating = ratingData[0]?.avgRating || 0;
    const reviewCount = Number(ratingData[0]?.count) || 0;

    return {
      user,
      totalCards: Number(totalCardsResult[0]?.count) || 0,
      totalSales,
      rating: Number(rating),
      reviewCount
    };
  }

  async getSellerCards(sellerId: string): Promise<UserCard[]> {
    return await db
      .select()
      .from(userCards)
      .where(and(eq(userCards.userId, sellerId), eq(userCards.forSale, true)))
      .orderBy(desc(userCards.createdAt));
  }

  async getCart(userId: string) {
    const items = await db
      .select({
        id: cartItems.id,
        cardId: cartItems.cardId,
        cardName: userCards.cardName,
        setName: sql<string>`coalesce(${cardSets.name}, ${userCards.setName})`,
        game: userCards.game,
        condition: userCards.condition,
        price: userCards.salePrice,
        quantity: cartItems.quantity,
        availableQuantity: userCards.quantity, // Available inventory
        cardImage: sql<string>`case when ${userCards.cardImage} is not null then 'has_image' else null end`,
        sellerId: userCards.userId,
        sellerName: sql<string>`coalesce(
          case 
            when ${users.firstName} is not null and ${users.lastName} is not null then ${users.firstName} || ' ' || ${users.lastName}
            when ${users.firstName} is not null then ${users.firstName}
            when ${users.lastName} is not null then ${users.lastName}
            else 'Unknown Seller'
          end, 
          'Unknown Seller'
        )`,
      })
      .from(cartItems)
      .innerJoin(userCards, eq(cartItems.cardId, userCards.id))
      .leftJoin(users, eq(userCards.userId, users.id))
      .leftJoin(cardSets, eq(userCards.cardSetId, cardSets.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(desc(cartItems.createdAt));

    const subtotal = items.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    // Group items by seller for smart shipping calculation
    const sellerGroups = items.reduce((groups, item) => {
      const sellerId = item.sellerId;
      if (!groups[sellerId]) {
        groups[sellerId] = {
          sellerId,
          sellerName: item.sellerName,
          items: [],
          subtotal: 0
        };
      }
      groups[sellerId].items.push(item);
      groups[sellerId].subtotal += (item.price || 0) * item.quantity;
      return groups;
    }, {} as Record<string, any>);

    // Calculate intelligent shipping costs
    const shipping = this.calculateSmartShipping(Object.values(sellerGroups), subtotal);
    const shippingDetails = this.getShippingBreakdown(Object.values(sellerGroups), subtotal);

    return {
      items: items.map(item => ({
        ...item,
        game: item.game || 'Unknown',
        condition: item.condition || 'Unknown',
        price: (item.price || 0) / 100, // Convert from cents to dollars
        availableQuantity: item.availableQuantity || 1, // Available inventory
      })),
      subtotal: subtotal / 100, // Convert from cents to dollars
      shipping: shipping / 100, // Convert from cents to dollars
      total: (subtotal + shipping) / 100, // Convert from cents to dollars
      itemCount,
      sellerGroups: Object.values(sellerGroups).map(group => ({
        ...group,
        subtotal: group.subtotal / 100,
        items: group.items.map((item: any) => ({
          ...item,
          price: (item.price || 0) / 100
        }))
      })),
      shippingDetails
    };
  }

  private calculateSmartShipping(sellerGroups: any[], totalSubtotal: number): number {
    // Smart shipping policy:
    // - Free shipping on orders $50+
    // - $4.99 base shipping for first seller
    // - $2.99 for each additional seller (consolidated shipping discount)
    // - Volume discount: 15% off shipping if 5+ items total
    // - Cap maximum shipping at $14.99 regardless of seller count

    if (totalSubtotal >= 5000) { // $50+ = free shipping
      return 0;
    }

    if (sellerGroups.length === 0) {
      return 0;
    }

    if (sellerGroups.length === 1) {
      // Single seller - standard $4.99 shipping
      return 499;
    }

    // Multiple sellers - smart consolidation
    let shippingCost = 499; // Base shipping for first seller
    
    // Add $2.99 for each additional seller (consolidated discount)
    shippingCost += (sellerGroups.length - 1) * 299;

    // Volume discount: 15% off if total items >= 5
    const totalItems = sellerGroups.reduce((sum, group) => 
      sum + group.items.reduce((itemSum: number, item: any) => itemSum + item.quantity, 0), 0
    );
    
    if (totalItems >= 5) {
      shippingCost = Math.round(shippingCost * 0.85); // 15% discount
    }

    // Cap maximum shipping at $14.99 regardless of seller count
    return Math.min(shippingCost, 1499);
  }

  private getShippingBreakdown(sellerGroups: any[], totalSubtotal: number) {
    const totalItems = sellerGroups.reduce((sum, group) => 
      sum + group.items.reduce((itemSum: number, item: any) => itemSum + item.quantity, 0), 0
    );

    const breakdown = {
      freeShippingThreshold: 50.00, // $50
      remainingForFreeShipping: Math.max(0, (5000 - totalSubtotal) / 100),
      isFreeShipping: totalSubtotal >= 5000,
      sellerCount: sellerGroups.length,
      hasConsolidatedDiscount: sellerGroups.length > 1,
      hasVolumeDiscount: totalItems >= 5,
      shippingPolicy: 'Smart Consolidation',
      baseShipping: 4.99,
      additionalSellerRate: 2.99,
      volumeDiscountThreshold: 5,
      volumeDiscountRate: 0.15,
      maxShippingCap: 14.99,
      explanation: this.getShippingExplanation(sellerGroups, totalSubtotal, totalItems)
    };

    return breakdown;
  }

  private getShippingExplanation(sellerGroups: any[], totalSubtotal: number, totalItems: number): string {
    if (totalSubtotal >= 5000) {
      return "Free shipping on orders $50+";
    }

    if (sellerGroups.length === 1) {
      return "Standard shipping from one seller";
    }

    let explanation = `Consolidated shipping from ${sellerGroups.length} sellers`;
    
    if (totalItems >= 5) {
      explanation += " with volume discount";
    }
    
    return explanation;
  }

  async addToCart(userId: string, cardId: number, quantity: number) {
    // Check if item already exists in cart
    const existingItem = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.cardId, cardId)))
      .limit(1);

    if (existingItem.length > 0) {
      // Update quantity
      const [updatedItem] = await db
        .update(cartItems)
        .set({ 
          quantity: existingItem[0].quantity + quantity,
          updatedAt: new Date()
        })
        .where(eq(cartItems.id, existingItem[0].id))
        .returning();
      return updatedItem;
    } else {
      // Add new item
      const [newItem] = await db
        .insert(cartItems)
        .values({
          userId,
          cardId,
          quantity,
        })
        .returning();
      return newItem;
    }
  }

  async updateCartItem(userId: string, itemId: number, quantity: number) {
    // First, get the cart item to find the card
    const cartItem = await db
      .select({
        id: cartItems.id,
        cardId: cartItems.cardId,
        availableQuantity: userCards.quantity
      })
      .from(cartItems)
      .innerJoin(userCards, eq(cartItems.cardId, userCards.id))
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, userId)))
      .limit(1);

    if (cartItem.length === 0) {
      throw new Error("Cart item not found");
    }

    const availableQuantity = cartItem[0].availableQuantity;
    
    // Validate quantity doesn't exceed available inventory
    if (quantity > availableQuantity) {
      throw new Error(`Only ${availableQuantity} items available`);
    }

    const [updatedItem] = await db
      .update(cartItems)
      .set({ 
        quantity,
        updatedAt: new Date()
      })
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, userId)))
      .returning();
    return updatedItem;
  }

  async removeFromCart(userId: string, itemId: number): Promise<void> {
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, userId)));
  }

  async clearCart(userId: string): Promise<void> {
    await db
      .delete(cartItems)
      .where(eq(cartItems.userId, userId));
  }

  // Merchant balance operations
  async getMerchantBalance(userId: string): Promise<MerchantBalance> {
    let [balance] = await db
      .select()
      .from(merchantBalances)
      .where(eq(merchantBalances.userId, userId));

    if (!balance) {
      // Create initial balance for new merchants
      [balance] = await db
        .insert(merchantBalances)
        .values({
          userId,
          availableBalance: "0.00",
          pendingBalance: "0.00",
          totalEarnings: "0.00",
          totalPayouts: "0.00"
        })
        .returning();
    }

    return balance;
  }

  async updateMerchantBalance(userId: string, updates: Partial<InsertMerchantBalance>): Promise<MerchantBalance> {
    const [updatedBalance] = await db
      .update(merchantBalances)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(merchantBalances.userId, userId))
      .returning();

    return updatedBalance;
  }

  async recordBalanceTransaction(transaction: InsertBalanceTransaction): Promise<BalanceTransaction> {
    const [newTransaction] = await db
      .insert(balanceTransactions)
      .values(transaction)
      .returning();

    return newTransaction;
  }

  async getBalanceTransactions(userId: string, limit: number = 50): Promise<BalanceTransaction[]> {
    return await db
      .select()
      .from(balanceTransactions)
      .where(eq(balanceTransactions.userId, userId))
      .orderBy(desc(balanceTransactions.createdAt))
      .limit(limit);
  }

  async processPaymentForPurchase(purchase: Purchase): Promise<void> {
    const platformFeeRate = 0.05; // 5% platform fee
    const saleAmount = Number(purchase.purchasePrice) / 100; // Convert from cents
    const platformFee = saleAmount * platformFeeRate;
    const sellerEarnings = saleAmount - platformFee;

    // Get current merchant balance
    const currentBalance = await this.getMerchantBalance(purchase.sellerId);
    
    // Update pending balance (funds held until order completion)
    const newPendingBalance = Number(currentBalance.pendingBalance) + sellerEarnings;
    
    await this.updateMerchantBalance(purchase.sellerId, {
      pendingBalance: newPendingBalance.toFixed(2)
    });

    // Record the transaction
    await this.recordBalanceTransaction({
      userId: purchase.sellerId,
      type: "sale",
      amount: sellerEarnings.toFixed(2),
      status: "pending",
      description: `Sale earnings for order #${purchase.id} (${purchase.quantity}x cards)`,
      referenceId: purchase.id.toString(),
      referenceType: "purchase",
      metadata: {
        originalAmount: saleAmount,
        platformFee: platformFee,
        buyerId: purchase.buyerId,
        cardId: purchase.cardId
      }
    });
  }

  // Payout operations
  async createPayoutRequest(payout: InsertPayoutRequest): Promise<PayoutRequest> {
    // Verify user has sufficient available balance
    const balance = await this.getMerchantBalance(payout.userId);
    const requestedAmount = Number(payout.amount);
    const availableAmount = Number(balance.availableBalance);

    if (requestedAmount > availableAmount) {
      throw new Error(`Insufficient balance. Available: $${availableAmount}, Requested: $${requestedAmount}`);
    }

    // Create payout request
    const [newPayout] = await db
      .insert(payoutRequests)
      .values(payout)
      .returning();

    // Record balance transaction for payout request
    await this.recordBalanceTransaction({
      userId: payout.userId,
      type: "payout",
      amount: `-${payout.amount}`, // Negative amount for payout
      status: "pending",
      description: `Payout request #${newPayout.id} via ${payout.payoutMethod}`,
      referenceId: newPayout.id.toString(),
      referenceType: "payout"
    });

    // Update available balance (reduce by payout amount)
    const newAvailableBalance = availableAmount - requestedAmount;
    await this.updateMerchantBalance(payout.userId, {
      availableBalance: newAvailableBalance.toFixed(2)
    });

    return newPayout;
  }

  async getPayoutRequests(userId: string, status?: string): Promise<PayoutRequest[]> {
    const whereConditions = [eq(payoutRequests.userId, userId)];
    
    if (status) {
      whereConditions.push(eq(payoutRequests.status, status));
    }

    return await db
      .select()
      .from(payoutRequests)
      .where(and(...whereConditions))
      .orderBy(desc(payoutRequests.createdAt));
  }

  async getAllPayoutRequests(status?: string): Promise<PayoutRequest[]> {
    const whereConditions = status ? [eq(payoutRequests.status, status)] : [];

    return await db
      .select()
      .from(payoutRequests)
      .where(whereConditions.length > 0 ? and(...whereConditions) : undefined)
      .orderBy(desc(payoutRequests.createdAt));
  }

  async updatePayoutRequest(payoutId: number, updates: Partial<InsertPayoutRequest>): Promise<PayoutRequest> {
    const [updatedPayout] = await db
      .update(payoutRequests)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(payoutRequests.id, payoutId))
      .returning();

    return updatedPayout;
  }

  async processPayoutRequest(payoutId: number): Promise<PayoutRequest> {
    const [payout] = await db
      .select()
      .from(payoutRequests)
      .where(eq(payoutRequests.id, payoutId));

    if (!payout) {
      throw new Error("Payout request not found");
    }

    if (payout.status !== "pending") {
      throw new Error("Payout request is not pending");
    }

    // Update payout status to completed
    const updatedPayout = await this.updatePayoutRequest(payoutId, {
      status: "completed",
      processedAt: new Date(),
      externalTransactionId: `txn_${Date.now()}` // Mock transaction ID
    });

    // Update balance transaction status
    await db
      .update(balanceTransactions)
      .set({ status: "completed" })
      .where(and(
        eq(balanceTransactions.referenceId, payoutId.toString()),
        eq(balanceTransactions.referenceType, "payout")
      ));

    // Update total payouts in merchant balance
    const balance = await this.getMerchantBalance(payout.userId);
    const newTotalPayouts = Number(balance.totalPayouts) + Number(payout.amount);
    
    await this.updateMerchantBalance(payout.userId, {
      totalPayouts: newTotalPayouts.toFixed(2),
      lastPayoutAt: new Date()
    });

    return updatedPayout;
  }

  // eBay integration operations
  async updateUserEbayInfo(userId: string, ebayData: {
    ebayUserId?: string;
    ebayToken?: string;
    ebayTokenExpiry?: Date;
    ebayRefreshToken?: string;
    ebayStoreEnabled?: boolean;
    ebayStoreName?: string;
    ebayStoreUrl?: string;
    ebayAutoSync?: boolean;
    ebayLastSync?: Date;
  }): Promise<User> {
    const [updatedUser] = await db
      .update(users)
      .set({
        ...ebayData,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId))
      .returning();
    
    if (!updatedUser) {
      throw new Error("User not found");
    }
    
    return updatedUser;
  }

  async getUserEbayInfo(userId: string): Promise<{
    ebayUserId: string | null;
    ebayStoreEnabled: boolean;
    ebayStoreName: string | null;
    ebayStoreUrl: string | null;
    ebayAutoSync: boolean;
    ebayLastSync: Date | null;
    tokenExpiry: Date | null;
  } | null> {
    const [user] = await db
      .select({
        ebayUserId: users.ebayUserId,
        ebayStoreEnabled: users.ebayStoreEnabled,
        ebayStoreName: users.ebayStoreName,
        ebayStoreUrl: users.ebayStoreUrl,
        ebayAutoSync: users.ebayAutoSync,
        ebayLastSync: users.ebayLastSync,
        tokenExpiry: users.ebayTokenExpiry
      })
      .from(users)
      .where(eq(users.id, userId));
    
    return user || null;
  }

  async updateCardEbaySync(cardId: number, ebayData: {
    ebayListingId?: string;
    ebayListingUrl?: string;
    ebayPrice?: number;
    ebayQuantity?: number;
    ebayStatus?: string;
    ebayLastSync?: Date;
    ebayAutoSync?: boolean;
    ebayError?: string;
  }): Promise<UserCard> {
    const [updatedCard] = await db
      .update(userCards)
      .set({
        ...ebayData,
        updatedAt: new Date()
      })
      .where(eq(userCards.id, cardId))
      .returning();
    
    if (!updatedCard) {
      throw new Error("Card not found");
    }
    
    return updatedCard;
  }

  async getCardsForEbaySync(userId: string, forSaleOnly: boolean = true): Promise<UserCard[]> {
    const conditions = [eq(userCards.userId, userId)];
    
    if (forSaleOnly) {
      conditions.push(eq(userCards.forSale, true));
    }
    
    return await db
      .select()
      .from(userCards)
      .where(and(...conditions))
      .orderBy(desc(userCards.updatedAt));
  }

  async createEbaySyncLog(log: InsertEbaySyncLog): Promise<EbaySyncLog> {
    const [newLog] = await db
      .insert(ebaySyncLogs)
      .values(log)
      .returning();
    
    return newLog;
  }

  async getEbaySyncLogs(userId: string, limit: number = 50): Promise<EbaySyncLog[]> {
    return await db
      .select()
      .from(ebaySyncLogs)
      .where(eq(ebaySyncLogs.userId, userId))
      .orderBy(desc(ebaySyncLogs.createdAt))
      .limit(limit);
  }

  async getEbayCategories(gameType?: string): Promise<EbayCategory[]> {
    const conditions = [eq(ebayCategories.isActive, true)];
    
    if (gameType) {
      conditions.push(eq(ebayCategories.gameType, gameType));
    }
    
    return await db
      .select()
      .from(ebayCategories)
      .where(and(...conditions))
      .orderBy(ebayCategories.level, ebayCategories.name);
  }

  async upsertEbayCategory(category: InsertEbayCategory): Promise<EbayCategory> {
    const [existingCategory] = await db
      .select()
      .from(ebayCategories)
      .where(eq(ebayCategories.ebayId, category.ebayId));
    
    if (existingCategory) {
      const [updatedCategory] = await db
        .update(ebayCategories)
        .set({
          ...category,
          updatedAt: new Date()
        })
        .where(eq(ebayCategories.ebayId, category.ebayId))
        .returning();
      
      return updatedCategory;
    } else {
      const [newCategory] = await db
        .insert(ebayCategories)
        .values(category)
        .returning();
      
      return newCategory;
    }
  }

  // eBay marketplace account deletion compliance operations
  async createEbayDeletionNotification(notification: InsertEbayDeletionNotification): Promise<EbayDeletionNotification> {
    const [newNotification] = await db
      .insert(ebayDeletionNotifications)
      .values(notification)
      .returning();

    return newNotification;
  }

  async getEbayDeletionNotifications(processed?: boolean): Promise<EbayDeletionNotification[]> {
    const conditions = [];
    
    if (processed !== undefined) {
      conditions.push(eq(ebayDeletionNotifications.processed, processed));
    }
    
    return await db
      .select()
      .from(ebayDeletionNotifications)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(ebayDeletionNotifications.createdAt));
  }

  async markEbayDeletionNotificationProcessed(
    notificationId: string, 
    deletedUserId?: string, 
    error?: string
  ): Promise<EbayDeletionNotification> {
    const [updatedNotification] = await db
      .update(ebayDeletionNotifications)
      .set({
        processed: true,
        processedAt: new Date(),
        deletedUserId: deletedUserId || null,
        processingError: error || null
      })
      .where(eq(ebayDeletionNotifications.notificationId, notificationId))
      .returning();

    return updatedNotification;
  }

  async getUserByEbayUserId(ebayUserId: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.ebayUserId, ebayUserId));

    return user;
  }

  async deleteUserDataForEbayDeletion(userId: string): Promise<void> {
    // Start transaction to ensure data consistency
    await db.transaction(async (tx) => {
      // Delete user's cart items
      await tx.delete(cartItems).where(eq(cartItems.userId, userId));
      
      // Delete user's reviews
      await tx.delete(reviews).where(eq(reviews.reviewerId, userId));
      
      // Delete user's balance transactions
      await tx.delete(balanceTransactions).where(eq(balanceTransactions.userId, userId));
      
      // Delete user's payout requests
      await tx.delete(payoutRequests).where(eq(payoutRequests.userId, userId));
      
      // Delete user's merchant balance
      await tx.delete(merchantBalances).where(eq(merchantBalances.userId, userId));
      
      // Delete user's eBay sync logs
      await tx.delete(ebaySyncLogs).where(eq(ebaySyncLogs.userId, userId));
      
      // Delete user's purchases (as buyer)
      await tx.delete(purchases).where(eq(purchases.buyerId, userId));
      
      // Handle purchases where user is seller - mark as cancelled
      await tx.update(purchases)
        .set({ 
          status: 'cancelled', 
          notes: 'Seller account deleted due to eBay marketplace account deletion' 
        })
        .where(eq(purchases.sellerId, userId));
      
      // Delete user's cards
      await tx.delete(userCards).where(eq(userCards.userId, userId));
      
      // Delete user's collections
      await tx.delete(collections).where(eq(collections.userId, userId));
      
      // Delete user's card analyses
      await tx.delete(cardAnalyses).where(eq(cardAnalyses.userId, userId));
      
      // Clear eBay-specific data and mark user as deleted
      await tx.update(users)
        .set({
          ebayUserId: null,
          ebayToken: null,
          ebayTokenExpiry: null,
          ebayRefreshToken: null,
          ebayStoreEnabled: false,
          ebayStoreName: null,
          ebayStoreUrl: null,
          ebayAutoSync: false,
          ebayLastSync: null,
          email: null, // Clear email for privacy
          firstName: 'Deleted',
          lastName: 'User',
          profileImageUrl: null,
          storeName: null,
          stripeConnectAccountId: null,
          stripeOnboardingComplete: false,
          stripeAccountStatus: 'inactive',
          updatedAt: new Date()
        })
        .where(eq(users.id, userId));
    });
  }

  // eBay webhook configuration operations
  async getEbayWebhookConfig(): Promise<EbayWebhookConfig | undefined> {
    const [config] = await db
      .select()
      .from(ebayWebhookConfig)
      .where(eq(ebayWebhookConfig.isActive, true))
      .orderBy(desc(ebayWebhookConfig.createdAt));

    return config;
  }

  async upsertEbayWebhookConfig(config: InsertEbayWebhookConfig): Promise<EbayWebhookConfig> {
    // Deactivate existing configs first
    await db
      .update(ebayWebhookConfig)
      .set({ isActive: false, updatedAt: new Date() });

    const [newConfig] = await db
      .insert(ebayWebhookConfig)
      .values(config)
      .returning();

    return newConfig;
  }

  async updateWebhookSubscriptionStatus(
    status: string, 
    challengeResponse?: string
  ): Promise<EbayWebhookConfig> {
    const [updatedConfig] = await db
      .update(ebayWebhookConfig)
      .set({
        subscriptionStatus: status,
        challengeResponse: challengeResponse || null,
        lastChallengeAt: challengeResponse ? new Date() : undefined,
        updatedAt: new Date()
      })
      .where(eq(ebayWebhookConfig.isActive, true))
      .returning();

    return updatedConfig;
  }
}

export const storage = new DatabaseStorage();
