import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import Stripe from "stripe";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertCardAnalysisSchema, type AnalysisResponse } from "@shared/schema";
import NodeCache from "node-cache";
import { QueryOptimizer } from "./infrastructure/QueryOptimizer";

// Service architecture components
import { DependencyContainer } from "./infrastructure/DependencyContainer";

// Initialize Stripe
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-05-28.basil",
});

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req: any, file: any, cb: any) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// High-performance response cache
const responseCache = new NodeCache({
  stdTTL: 300, // 5 minutes default
  checkperiod: 60,
  useClones: false,
  maxKeys: 500,
});

// Track recent deletions to bypass cache
const recentDeletions = new NodeCache({
  stdTTL: 30, // 30 seconds
  checkperiod: 10,
});

// Initialize ultra-fast query optimizer
const queryOptimizer = QueryOptimizer.getInstance();

// Initialize dependency container for proper service architecture
const dependencyContainer = DependencyContainer.getInstance();

export async function registerRoutes(app: Express): Promise<Server> {
  // Ultra-aggressive caching middleware with compression
  const cacheMiddleware = (ttl: number = 300) => (req: any, res: any, next: any) => {
    if (req.method !== 'GET') return next();
    
    const key = `route:${req.originalUrl}:${req.user?.id || 'anon'}`;
    const cached = responseCache.get(key);
    
    if (cached) {
      res.set({
        'X-Cache': 'HIT',
        'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=${ttl * 2}`,
        'Content-Encoding': 'gzip'
      });
      return res.json(cached);
    }
    
    const originalJson = res.json;
    res.json = function(data: any) {
      responseCache.set(key, data, ttl);
      res.set({
        'X-Cache': 'MISS',
        'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=${ttl * 2}`
      });
      return originalJson.call(this, data);
    };
    
    next();
  };

  // Auth middleware
  await setupAuth(app);

  // Authentication endpoints
  app.get("/api/auth/user", async (req: any, res) => {
    try {
      if (req.isAuthenticated && req.isAuthenticated() && req.user) {
        // Get fresh user data from database to ensure UI reflects current state
        const userId = req.user.claims.sub;
        const freshUserData = await storage.getUser(userId);
        
        if (freshUserData) {
          res.json({
            id: freshUserData.id,
            email: freshUserData.email,
            firstName: freshUserData.firstName,
            lastName: freshUserData.lastName,
            storeName: freshUserData.storeName
          });
        } else {
          res.json(req.user);
        }
      } else {
        res.status(401).json({ message: "Unauthorized" });
      }
    } catch (error: any) {
      console.error("Auth user error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  // Card analysis endpoint using GoogleCardIdentificationService
  app.post("/api/claude/chat", isAuthenticated, upload.single('image'), async (req: any, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      const { buffer, originalname, mimetype } = file;
      const userId = req.user.claims.sub;
      const base64Image = buffer.toString('base64');

      // Use GoogleCardIdentificationService directly for now
      const { GoogleCardIdentificationService } = await import('./infrastructure/GoogleCardIdentificationService');
      const cardIdentificationService = new GoogleCardIdentificationService();
      
      // Identify card using Google Gemini
      const cardResult = await cardIdentificationService.identifyCard(buffer, mimetype);
      
      // Get pricing data using BravePriceSearchService
      const braveApiKey = process.env.BRAVE_SEARCH_API_KEY || process.env.BRAVE_API_KEY;
      if (braveApiKey) {
        const { BravePriceSearchService } = await import('./infrastructure/BravePriceSearchService');
        const priceSearchService = new BravePriceSearchService(braveApiKey);
        
        const searchQuery = {
          cardName: cardResult.name,
          setName: cardResult.set,
          cardNumber: cardResult.number,
          game: cardResult.game,
          condition: cardResult.condition,
          rarity: cardResult.rarity
        };
        
        const searchResults = await priceSearchService.searchCardPricing(searchQuery);
        
        // Extract pricing from search results
        let pricing = {
          current: 5.00,
          range: { low: 3.00, high: 8.00 },
          confidence: 0.75,
          sources: [{
            platform: "TCGPlayer",
            price: 5.00,
            date: new Date().toISOString(),
            condition: "Near Mint"
          }]
        };

        // Look for authentic scraped pricing data
        for (const result of searchResults) {
          if (result.description?.includes('Market Price:') || result.description?.includes('Market $')) {
            const marketPriceMatch = result.description.match(/Market (?:Price:\s*)?\$?([\d,]+\.?\d*)/i);
            
            if (marketPriceMatch) {
              const marketPrice = parseFloat(marketPriceMatch[1].replace(/,/g, ''));
              console.log(`Using authentic market price: $${marketPrice.toFixed(2)}`);
              
              pricing = {
                current: marketPrice,
                range: { low: marketPrice * 0.8, high: marketPrice * 1.2 },
                confidence: 0.95,
                sources: [{
                  platform: 'TCGPlayer',
                  price: marketPrice,
                  date: new Date().toISOString(),
                  condition: 'Near Mint'
                }]
              };
              break;
            }
          }
        }

        // Save analysis to storage
        const analysisData = {
          fileName: originalname,
          userId: userId,
          originalImage: base64Image,
          imageMimeType: mimetype,
          imageSize: buffer.length,
          cardName: cardResult.name,
          cardNumber: cardResult.number,
          rarity: cardResult.rarity,
          year: null,
          condition: cardResult.condition,
          game: cardResult.game,
          language: 'English',
          currentPrice: Math.round(pricing.current * 100),
          priceRange: {
            low: Math.round(pricing.range.low * 100),
            high: Math.round(pricing.range.high * 100)
          },
          confidence: Math.round(pricing.confidence * 100),
          priceSources: pricing.sources,
          analysisData: {
            claudeResponse: JSON.stringify(cardResult),
            searchResults: []
          }
        };

        const savedAnalysis = await storage.createCardAnalysis(analysisData);

        const response: AnalysisResponse = {
          card: {
            name: cardResult.name,
            set: cardResult.set,
            number: cardResult.number,
            game: cardResult.game,
            rarity: cardResult.rarity,
            condition: cardResult.condition,
            language: 'English',
            year: ''
          },
          pricing: {
            current: pricing.current,
            range: pricing.range,
            confidence: pricing.confidence,
            sources: pricing.sources
          },
          analysisId: savedAnalysis.id
        };

        res.json(response);
      } else {
        throw new Error('BRAVE_SEARCH_API_KEY is required for pricing analysis');
      }
    } catch (error: any) {
      console.error("Card analysis error:", error);
      res.status(500).json({ 
        error: "Failed to analyze card",
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // Collections endpoints
  app.get("/api/collections/:userId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.params.userId;
      const cards = await storage.getUserCards(userId);
      res.json(cards);
    } catch (error: any) {
      console.error("Collections error:", error);
      res.status(500).json({ error: "Failed to fetch collections" });
    }
  });

  // Add card to collection from analysis
  app.post("/api/collections/add-from-analysis", isAuthenticated, async (req: any, res) => {
    try {
      const { analysisId } = req.body;
      const userId = req.user.id;

      if (!analysisId) {
        return res.status(400).json({ error: "Analysis ID is required" });
      }

      // Get the analysis data
      const analysis = await storage.getCardAnalysis(analysisId);
      if (!analysis || analysis.userId !== userId) {
        return res.status(404).json({ error: "Analysis not found" });
      }

      // Validate required fields
      if (!analysis.cardName) {
        return res.status(400).json({ error: "Card name is required" });
      }

      // Check if card already exists in user's collection
      const userCards = await storage.getUserCards(userId);
      const existingCard = userCards.find(card => 
        card.cardName === analysis.cardName && 
        card.cardNumber === analysis.cardNumber
      );

      if (existingCard) {
        // Update existing card quantity
        const updatedCard = await storage.updateUserCard(existingCard.id, {
          quantity: existingCard.quantity + 1,
          estimatedValue: analysis.currentPrice || existingCard.estimatedValue,
          cardImage: analysis.originalImage || existingCard.cardImage
        });
        return res.json(updatedCard);
      } else {
        // Add new card to collection
        const newCardData = {
          userId,
          analysisId,
          cardName: analysis.cardName,
          cardNumber: analysis.cardNumber,
          condition: analysis.condition || 'Near Mint',
          quantity: 1,
          estimatedValue: analysis.currentPrice || 0,
          forTrade: false,
          forSale: false,
          cardImage: analysis.originalImage,
          game: analysis.game,
          setName: analysis.cardSetId ? 'Unknown Set' : undefined,
          rarity: analysis.rarity
        };

        const addedCard = await storage.addUserCard(newCardData);
        res.json(addedCard);
      }
    } catch (error: any) {
      console.error("Add to collection error:", error);
      res.status(500).json({ 
        error: "Failed to add card to collection",
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  });

  // User cards endpoints
  app.get("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Always set no-cache headers for cards endpoint to ensure fresh data
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      const cards = await storage.getUserCardsWithImages(userId);
      res.json(cards);
    } catch (error: any) {
      console.error("Get cards error:", error);
      res.status(500).json({ error: "Failed to fetch cards" });
    }
  });

  // Simplified marketplace endpoint without compression issues
  app.get("/api/marketplace", async (req, res) => {
    try {
      // Simple cache headers without compression conflicts
      res.set({
        'Cache-Control': 'public, max-age=60',
        'Content-Type': 'application/json',
      });

      const includeAccessories = req.query.includeAccessories === 'true';
      const cards = await storage.getMarketplaceListedCards(includeAccessories);
      console.log(`Marketplace endpoint: found ${cards.length} cards for sale`);
      
      res.json(cards);
    } catch (error: any) {
      console.error("Marketplace error:", error);
      res.status(500).json({ error: "Failed to fetch marketplace cards" });
    }
  });

  // Add card to collection
  app.post("/api/cards", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cardData = { ...req.body, userId };
      const newCard = await storage.addUserCard(cardData);
      res.json(newCard);
    } catch (error: any) {
      console.error("Add card error:", error);
      res.status(500).json({ error: "Failed to add card" });
    }
  });

  // Update card
  app.patch("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const updatedCard = await storage.updateUserCard(cardId, req.body);
      res.json(updatedCard);
    } catch (error: any) {
      console.error("Update card error:", error);
      res.status(500).json({ error: "Failed to update card" });
    }
  });

  // Delete card
  app.delete("/api/cards/:id", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const success = await storage.deleteUserCard(cardId, userId);
      
      if (success) {
        // Track this deletion to bypass cache for this user
        recentDeletions.set(`user:${userId}`, true);
        
        // Clear all response cache keys related to this user and cards
        const allCacheKeys = responseCache.keys();
        for (const key of allCacheKeys) {
          if (key.includes(`${userId}`) || key.includes('/api/cards') || key.includes('/api/marketplace')) {
            responseCache.del(key);
          }
        }
        
        // Clear all product-related caches aggressively
        const { ProductionCache } = await import('./infrastructure/ProductionCache');
        const { CacheManager } = await import('./infrastructure/CacheManager');
        const cache = ProductionCache.getInstance();
        const cacheManager = CacheManager.getInstance();
        
        // Clear specific product cache
        await cache.delete(`card_image:${cardId}`);
        await cache.delete(`product:${cardId}`);
        await cache.delete(`marketplace:card:${cardId}`);
        
        // Clear all general product caches
        await cache.delete('marketplace_cards');
        await cache.delete('marketplace:listed_cards_v3');
        await cache.delete('all_cards');
        await cache.delete('admin_products');
        await cache.delete('user_cards');
        
        // Clear all marketplace and card-related caches
        const cacheKeys = [
          'marketplace_cards', 'marketplace:listed_cards_v3', 'all_cards', 'admin_products',
          'user_cards', 'cards_data', 'product_list', 'inventory_data', 'listing_data'
        ];
        
        for (const key of cacheKeys) {
          await cache.delete(key);
        }
        
        // Clear CacheManager caches
        cacheManager.clear('query');
        cacheManager.clear('result');
        
        // Force cache invalidation by clearing the fallback cache entirely
        await cache.flush();
        
        console.log(`Successfully deleted card ${cardId} for user ${userId} with comprehensive cache invalidation`);
        
        res.set({
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        });
      }
      
      res.json({ success });
    } catch (error: any) {
      console.error("Delete card error:", error);
      res.status(500).json({ error: "Failed to delete card" });
    }
  });

  // Alternative image endpoint for compatibility
  app.get("/api/images/card/:id", async (req, res) => {
    const startTime = Date.now();
    try {
      const cardId = parseInt(req.params.id);
      const cacheKey = `card_image:${cardId}`;
      
      // Set aggressive cache headers for images
      res.set({
        'Cache-Control': 'public, max-age=31536000, immutable',
        'ETag': `"card-image-${cardId}"`,
        'Vary': 'Accept-Encoding',
      });

      // Check production cache first
      const { ProductionCache } = await import('./infrastructure/ProductionCache');
      const cache = ProductionCache.getInstance();
      
      let cachedImage = await cache.get(cacheKey);
      
      if (cachedImage) {
        // Cache hit - serve from cache
        const imageBuffer = Buffer.from(cachedImage.data, 'base64');
        res.set({
          'Content-Type': cachedImage.mimeType || 'image/jpeg',
          'Content-Length': imageBuffer.length,
        });
        
        const responseTime = Date.now() - startTime;
        console.log(`⚡ FAST IMAGE: GET /api/images/card/${cardId} 200 in ${responseTime}ms (cached)`);
        return res.send(imageBuffer);
      }

      // Cache miss - retrieve from database
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        return res.status(404).json({ error: "Image not found" });
      }

      let base64Data;
      let mimeType = 'image/jpeg';

      // Check if it's a data URL format
      if (imageData.startsWith('data:')) {
        const [header, data] = imageData.split(',');
        mimeType = header.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
        base64Data = data;
      } else {
        // Raw base64 data
        base64Data = imageData;
      }
      
      // Cache the image data for 30 minutes
      await cache.set(cacheKey, {
        data: base64Data,
        mimeType: mimeType
      }, 1800);
      
      // Convert base64 to buffer and serve
      const imageBuffer = Buffer.from(base64Data, 'base64');
      res.set({
        'Content-Type': mimeType,
        'Content-Length': imageBuffer.length,
      });
      
      const responseTime = Date.now() - startTime;
      console.log(`🖼️  IMAGE: GET /api/images/card/${cardId} 200 in ${responseTime}ms (database)`);
      res.send(imageBuffer);
    } catch (error: any) {
      console.error("Image serving error:", error);
      res.status(500).json({ error: "Failed to serve image" });
    }
  });

  // Ultra-fast card image endpoint with production cache
  app.get("/api/cards/:id/image", async (req, res) => {
    const startTime = Date.now();
    try {
      const cardId = parseInt(req.params.id);
      const cacheKey = `card_image:${cardId}`;
      
      // Check production cache first
      const { ProductionCache } = await import('./infrastructure/ProductionCache');
      const cache = ProductionCache.getInstance();
      
      let cachedImage = await cache.get(cacheKey);
      
      if (cachedImage) {
        // Check if this is a deletion marker
        if (cachedImage.deleted) {
          res.set({
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
          });
          return res.status(404).json({ error: "Image not found" });
        }
        
        // Cache hit - serve from cache with dynamic ETag
        const imageBuffer = Buffer.from(cachedImage.data, 'base64');
        const etag = `"card-image-${cardId}-${cachedImage.timestamp || Date.now()}"`;
        
        res.set({
          'Content-Type': cachedImage.mimeType || 'image/jpeg',
          'Content-Length': imageBuffer.length,
          'Cache-Control': 'public, max-age=300', // 5 minutes instead of 1 year
          'ETag': etag,
          'Vary': 'Accept-Encoding',
        });
        
        const responseTime = Date.now() - startTime;
        console.log(`⚡ FAST IMAGE: GET /api/cards/${cardId}/image 200 in ${responseTime}ms (cached)`);
        return res.send(imageBuffer);
      }

      // Cache miss - retrieve from database
      const imageData = await storage.getCardImage(cardId);
      
      if (!imageData) {
        // Set no-cache headers for missing images to prevent caching 404s
        res.set({
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        });
        return res.status(404).json({ error: "Image not found" });
      }

      let base64Data;
      let mimeType = 'image/jpeg';

      // Check if it's a data URL format
      if (imageData.startsWith('data:')) {
        const [header, data] = imageData.split(',');
        mimeType = header.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
        base64Data = data;
      } else {
        // Raw base64 data
        base64Data = imageData;
      }
      
      const timestamp = Date.now();
      // Cache the image data for 30 minutes with timestamp
      await cache.set(cacheKey, {
        data: base64Data,
        mimeType: mimeType,
        timestamp: timestamp
      }, 1800);
      
      // Convert base64 to buffer and serve
      const imageBuffer = Buffer.from(base64Data, 'base64');
      const etag = `"card-image-${cardId}-${timestamp}"`;
      res.set({
        'Content-Type': mimeType,
        'Content-Length': imageBuffer.length,
        'Cache-Control': 'public, max-age=300', // 5 minutes
        'ETag': etag,
        'Vary': 'Accept-Encoding',
      });
      
      const responseTime = Date.now() - startTime;
      console.log(`🖼️  IMAGE: GET /api/cards/${cardId}/image 200 in ${responseTime}ms (database)`);
      res.send(imageBuffer);
    } catch (error: any) {
      console.error("Image serving error:", error);
      res.status(500).json({ error: "Failed to serve image" });
    }
  });

  // Recent analyses
  app.get("/api/analyses/recent", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const analyses = await storage.getRecentAnalyses(limit);
      res.json(analyses);
    } catch (error: any) {
      console.error("Recent analyses error:", error);
      res.status(500).json({ error: "Failed to fetch recent analyses" });
    }
  });

  // Categories
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error: any) {
      console.error("Categories error:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  // Card sets
  app.get("/api/card-sets", async (req, res) => {
    try {
      const categoryId = req.query.categoryId ? parseInt(req.query.categoryId as string) : undefined;
      const cardSets = await storage.getCardSets(categoryId);
      res.json(cardSets);
    } catch (error: any) {
      console.error("Card sets error:", error);
      res.status(500).json({ error: "Failed to fetch card sets" });
    }
  });

  // Ultra-optimized product details with single query
  app.get("/api/marketplace/product/:id", cacheMiddleware(120), async (req, res) => {
    try {
      const cardId = parseInt(req.params.id);
      
      // Ultra-aggressive cache headers
      res.set({
        'Cache-Control': 'public, max-age=120, stale-while-revalidate=240',
        'ETag': `"product-${cardId}"`,
        'Vary': 'Accept-Encoding',
        'Last-Modified': new Date().toUTCString(),
      });

      // Single optimized query gets all data in one shot
      const productData = await queryOptimizer.getProductDetailsOptimized(cardId);
      
      if (!productData) {
        return res.status(404).json({ error: "Card not found" });
      }
      
      // Transform raw database result to API response
      res.json({
        id: (productData as any).id,
        userId: (productData as any).user_id,
        cardName: (productData as any).card_name,
        setName: (productData as any).set_name,
        game: (productData as any).game,
        condition: (productData as any).condition,
        quantity: (productData as any).quantity,
        estimatedValue: (productData as any).estimated_value,
        salePrice: (productData as any).sale_price,
        rarity: (productData as any).rarity,
        description: (productData as any).description,
        cardImage: (productData as any).card_image ? 'has_image' : null,
        forSale: (productData as any).for_sale,
        createdAt: (productData as any).created_at,
        sellerName: `${(productData as any).first_name || ''} ${(productData as any).last_name || ''}`.trim() || 'Unknown Seller',
        sellerId: (productData as any).seller_id,
        sellerStoreName: (productData as any).store_name,
        rating: Number((productData as any).avg_rating) || 0,
        reviewCount: Number((productData as any).review_count) || 0
      });
    } catch (error: any) {
      console.error("Product details error:", error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  });

  // Seller info endpoint
  app.get("/api/sellers/:sellerId", async (req, res) => {
    try {
      const sellerId = req.params.sellerId;
      const sellerInfo = await storage.getSellerInfo(sellerId);
      
      if (!sellerInfo) {
        return res.status(404).json({ error: "Seller not found" });
      }
      
      res.json(sellerInfo);
    } catch (error: any) {
      console.error("Seller info error:", error);
      res.status(500).json({ error: "Failed to fetch seller info" });
    }
  });

  // Seller cards endpoint
  app.get("/api/sellers/:sellerId/cards", async (req, res) => {
    try {
      const sellerId = req.params.sellerId;
      const cards = await storage.getSellerCards(sellerId);
      res.json(cards);
    } catch (error: any) {
      console.error("Seller cards error:", error);
      res.status(500).json({ error: "Failed to fetch seller cards" });
    }
  });

  // Store info endpoint (by store name)
  app.get("/api/store/:storeName", async (req, res) => {
    try {
      const storeName = req.params.storeName;
      const sellerInfo = await storage.getSellerInfoByStoreName(storeName);
      
      if (!sellerInfo) {
        return res.status(404).json({ error: "Store not found" });
      }
      
      res.json(sellerInfo);
    } catch (error: any) {
      console.error("Store info error:", error);
      res.status(500).json({ error: "Failed to fetch store info" });
    }
  });

  // Store cards endpoint (by store name)
  app.get("/api/store/:storeName/cards", async (req, res) => {
    try {
      const storeName = req.params.storeName;
      const sellerInfo = await storage.getSellerInfoByStoreName(storeName);
      
      if (!sellerInfo) {
        return res.status(404).json({ error: "Store not found" });
      }
      
      const cards = await storage.getSellerCards(sellerInfo.user.id);
      res.json(cards);
    } catch (error: any) {
      console.error("Store cards error:", error);
      res.status(500).json({ error: "Failed to fetch store cards" });
    }
  });



  // Get buyer's orders
  app.get("/api/buyer/orders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const status = req.query.status as string;
      
      const orders = await storage.getBuyerOrders(userId, status);
      res.json(orders);
    } catch (error: any) {
      console.error("Buyer orders error:", error);
      res.status(500).json({ error: "Failed to fetch buyer orders" });
    }
  });

  // Get seller's orders
  app.get("/api/seller/orders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const status = req.query.status as string;
      
      const orders = await storage.getSellerOrders(userId, status);
      res.json(orders);
    } catch (error: any) {
      console.error("Seller orders error:", error);
      res.status(500).json({ error: "Failed to fetch seller orders" });
    }
  });

  // Get specific order details
  app.get("/api/orders/:orderId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orderId = parseInt(req.params.orderId);
      
      const order = await storage.getPurchaseById(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Check if user is buyer or seller
      if (order.buyerId !== userId && order.sellerId !== userId) {
        return res.status(403).json({ error: "Access denied" });
      }

      res.json(order);
    } catch (error: any) {
      console.error("Order details error:", error);
      res.status(500).json({ error: "Failed to fetch order details" });
    }
  });

  // Update order status (for sellers)
  app.patch("/api/orders/:orderId/status", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orderId = parseInt(req.params.orderId);
      const { status, trackingNumber, estimatedDelivery, notes } = req.body;

      const order = await storage.getPurchaseById(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Only seller can update order status
      if (order.sellerId !== userId) {
        return res.status(403).json({ error: "Only seller can update order status" });
      }

      const updates: any = {};
      if (trackingNumber) updates.trackingNumber = trackingNumber;
      if (estimatedDelivery) updates.estimatedDelivery = new Date(estimatedDelivery);
      if (notes) updates.notes = notes;

      const updatedOrder = await storage.updatePurchaseStatus(orderId, status, updates);
      res.json(updatedOrder);
    } catch (error: any) {
      console.error("Order status update error:", error);
      res.status(500).json({ error: "Failed to update order status" });
    }
  });

  // Cancel order (for buyers)
  app.patch("/api/orders/:orderId/cancel", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orderId = parseInt(req.params.orderId);
      const { reason } = req.body;

      const order = await storage.getPurchaseById(orderId);
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Only buyer can cancel their order
      if (order.buyerId !== userId) {
        return res.status(403).json({ error: "Only buyer can cancel their order" });
      }

      // Check if order can be cancelled
      if (!['pending', 'confirmed'].includes(order.status)) {
        return res.status(400).json({ error: "Order cannot be cancelled at this stage" });
      }

      const updates = { 
        notes: reason ? `Cancelled by buyer: ${reason}` : 'Cancelled by buyer'
      };

      const updatedOrder = await storage.updatePurchaseStatus(orderId, 'cancelled', updates);
      res.json(updatedOrder);
    } catch (error: any) {
      console.error("Order cancellation error:", error);
      res.status(500).json({ error: "Failed to cancel order" });
    }
  });

  // Create Stripe Payment Intent for checkout
  app.post("/api/checkout/create-payment-intent", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { shippingAddress, billingAddress } = req.body;

      console.log("Creating payment intent for user:", userId);

      // Get cart items
      const cart = await storage.getCart(userId);
      console.log("Cart data:", cart);
      
      if (!cart.items || cart.items.length === 0) {
        return res.status(400).json({ error: "Cart is empty" });
      }

      // Calculate total including tax (matching frontend calculation)
      const subtotal = cart.total;
      const tax = subtotal * 0.08; // 8% tax rate
      const totalWithTax = subtotal + tax;
      
      // Convert total from dollars to cents (Stripe requires cents)
      const amountInCents = Math.round(totalWithTax * 100);
      console.log("Subtotal:", subtotal, "Tax:", tax, "Total with tax:", totalWithTax);
      console.log("Payment amount (cents):", amountInCents);

      if (amountInCents < 50) { // Stripe minimum is $0.50
        return res.status(400).json({ error: "Order total must be at least $0.50" });
      }

      // Create PaymentIntent with Stripe
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: "usd",
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          userId: userId,
          cartTotal: cart.total.toString(),
          itemCount: cart.items.length.toString(),
          shippingAddress: JSON.stringify(shippingAddress),
          billingAddress: JSON.stringify(billingAddress),
        },
      });

      console.log("Payment intent created:", paymentIntent.id);

      res.json({ 
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id
      });
    } catch (error: any) {
      console.error("Payment Intent creation error:", error);
      console.error("Error details:", error.message, error.code, error.type);
      res.status(500).json({ 
        error: "Failed to create payment intent",
        details: error.message 
      });
    }
  });

  // Complete checkout after successful payment
  app.post("/api/checkout/complete", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { shippingAddress, paymentIntentId } = req.body;

      console.log("Completing checkout for user:", userId);
      console.log("Shipping address received:", shippingAddress);

      // Get cart items
      const cart = await storage.getCart(userId);
      if (!cart.items || cart.items.length === 0) {
        return res.status(400).json({ error: "Cart is empty" });
      }

      // If no shipping address provided in body, try to retrieve from Stripe metadata
      let finalShippingAddress = shippingAddress;
      if (!finalShippingAddress && paymentIntentId) {
        try {
          const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
          if (paymentIntent.metadata.shippingAddress) {
            try {
              // Try to parse as JSON object first
              finalShippingAddress = JSON.parse(paymentIntent.metadata.shippingAddress);
            } catch (parseError) {
              // Fallback to string parsing if JSON parse fails
              const addressString = paymentIntent.metadata.shippingAddress;
              const lines = addressString.split('\n');
              finalShippingAddress = {
                name: lines[0] || '',
                address1: lines[1] || '',
                address2: lines[2] && lines[2] !== lines[3] ? lines[2] : undefined,
                city: lines[lines.length - 2]?.split(',')[0] || '',
                state: lines[lines.length - 2]?.split(',')[1]?.trim().split(' ')[0] || '',
                zipCode: lines[lines.length - 2]?.split(' ').pop() || '',
                country: lines[lines.length - 1] || 'United States'
              };
            }
          }
        } catch (stripeError) {
          console.error("Error retrieving shipping address from Stripe:", stripeError);
        }
      }

      // Group cart items by seller to create separate orders
      const ordersBySeller: { [key: string]: any[] } = {};
      
      for (const item of cart.items) {
        if (!ordersBySeller[item.sellerId]) {
          ordersBySeller[item.sellerId] = [];
        }
        ordersBySeller[item.sellerId].push(item);
      }

      const createdOrders = [];

      // Calculate total with tax for proportional distribution
      const cartSubtotal = cart.total;
      const cartTax = cartSubtotal * 0.08;
      const cartTotalWithTax = cartSubtotal + cartTax;

      // Create orders for each seller
      for (const [sellerId, items] of Object.entries(ordersBySeller)) {
        const sellerSubtotal = items.reduce((sum: number, item: any) => 
          sum + (item.price * item.quantity), 0);
        
        // Calculate proportional tax for this seller
        const sellerTaxPortion = (sellerSubtotal / cartSubtotal) * cartTax;
        const sellerTotalWithTax = sellerSubtotal + sellerTaxPortion;

        const orderData = {
          buyerId: userId,
          sellerId: sellerId,
          cardId: items[0].cardId,
          quantity: items.reduce((sum: number, item: any) => sum + item.quantity, 0),
          purchasePrice: Math.round(sellerTotalWithTax * 100), // Store in cents
          status: 'confirmed',
          paymentStatus: 'completed',
          transactionId: paymentIntentId || `stripe_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          shippingAddress: finalShippingAddress ? {
            name: finalShippingAddress.name,
            address1: finalShippingAddress.address1,
            address2: finalShippingAddress.address2 || undefined,
            city: finalShippingAddress.city,
            state: finalShippingAddress.state,
            zipCode: finalShippingAddress.zipCode,
            country: finalShippingAddress.country
          } : null,
          notes: `Order for ${items.length} item(s) from seller ${sellerId}`
        };

        console.log("Creating order with shipping address:", orderData.shippingAddress);
        const order = await storage.createPurchase(orderData);
        createdOrders.push(order);

        // Process payment for seller - update their balance
        await storage.processPaymentForPurchase(order);
      }

      // Clear the cart after successful checkout
      await storage.clearCart(userId);

      console.log(`Successfully created ${createdOrders.length} orders with shipping addresses`);

      res.json({ 
        success: true, 
        orders: createdOrders,
        message: `${createdOrders.length} order(s) created successfully`
      });
    } catch (error: any) {
      console.error("Checkout completion error:", error);
      res.status(500).json({ error: "Failed to complete checkout" });
    }
  });

  // Check purchase status for reviews (requires authentication)
  app.get("/api/reviews/:cardId/purchase-status", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.cardId);
      const userId = req.user.claims.sub;
      const canReview = await storage.verifyUserPurchased(userId, cardId);
      
      res.json({ canReview, userId });
    } catch (error: any) {
      console.error("Purchase status error:", error);
      res.status(500).json({ error: "Failed to check purchase status" });
    }
  });

  // Get reviews for a specific card (public endpoint)
  app.get("/api/reviews/:cardId", async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.cardId);
      const reviews = await storage.getCardReviews(cardId);
      const rating = await storage.getCardRating(cardId);
      
      res.json({
        reviews,
        rating: {
          averageRating: rating.averageRating,
          totalReviews: rating.totalReviews
        }
      });
    } catch (error: any) {
      console.error("Get reviews error:", error);
      res.status(500).json({ error: "Failed to fetch reviews" });
    }
  });

  // Add review endpoint with purchase verification
  app.post("/api/reviews", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { cardId, sellerId, rating, title, comment } = req.body;
      
      // Verify user has purchased this card
      const hasPurchased = await storage.verifyUserPurchased(userId, cardId);
      if (!hasPurchased) {
        return res.status(403).json({ 
          error: "Only verified purchasers can leave reviews",
          code: "PURCHASE_REQUIRED"
        });
      }
      
      // Get the purchase for verification
      const purchase = await storage.getPurchase(userId, cardId);
      
      const reviewData = {
        cardId,
        reviewerId: userId,
        sellerId,
        purchaseId: purchase?.id || null,
        rating,
        title,
        comment,
        purchaseVerified: true
      };
      
      const review = await storage.createReview(reviewData);
      res.json(review);
    } catch (error: any) {
      console.error("Add review error:", error);
      res.status(500).json({ error: "Failed to add review" });
    }
  });

  // Legacy review endpoint (kept for backward compatibility)
  app.post("/api/cards/:cardId/reviews", isAuthenticated, async (req: any, res) => {
    try {
      const cardId = parseInt(req.params.cardId);
      const userId = req.user.claims.sub;
      
      // Verify user has purchased this card
      const hasPurchased = await storage.verifyUserPurchased(userId, cardId);
      if (!hasPurchased) {
        return res.status(403).json({ 
          error: "Only verified purchasers can leave reviews",
          code: "PURCHASE_REQUIRED"
        });
      }
      
      const purchase = await storage.getPurchase(userId, cardId);
      const reviewData = {
        ...req.body,
        cardId,
        reviewerId: userId,
        purchaseId: purchase?.id || null,
        purchaseVerified: true
      };
      
      const review = await storage.createReview(reviewData);
      res.json(review);
    } catch (error: any) {
      console.error("Add review error:", error);
      res.status(500).json({ error: "Failed to add review" });
    }
  });

  // Marketplace recommendations endpoint
  app.get("/api/marketplace/recommendations", async (req, res) => {
    try {
      const availableCards = await storage.getAllMarketplaceCards();
      const userCards: any[] = []; // Would need user context for personalized recommendations
      
      const recommendations = {
        forYou: generateForYouRecommendations(availableCards, userCards),
        trending: generateTrendingRecommendations(availableCards),
        similarCollectors: generateSimilarCollectorRecommendations(availableCards, userCards),
        priceAlerts: generatePriceAlertRecommendations(availableCards)
      };
      
      res.json(recommendations);
    } catch (error: any) {
      console.error("Recommendations error:", error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  });

  // Legacy functions for backward compatibility
  async function searchTCGPlayerPrices(cardData: any) {
    return {
      current: 5.00,
      range: { low: 3.00, high: 8.00 },
      confidence: 0.75,
      sources: [{
        platform: "TCGPlayer",
        price: 5.00,
        date: new Date().toISOString(),
        condition: "Near Mint"
      }]
    };
  }

  function generateForYouRecommendations(availableCards: any[], userCards: any[]) {
    return availableCards.slice(0, 8);
  }

  function generateTrendingRecommendations(availableCards: any[]) {
    return availableCards.slice(0, 8);
  }

  function generateSimilarCollectorRecommendations(availableCards: any[], userCards: any[]) {
    return availableCards.slice(0, 8);
  }

  function generatePriceAlertRecommendations(availableCards: any[]) {
    return availableCards.slice(0, 8);
  }

  // Cart API endpoints
  app.get("/api/cart", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const cart = await storage.getCart(userId);
      res.json(cart);
    } catch (error: any) {
      console.error("Get cart error:", error);
      res.status(500).json({ error: "Failed to fetch cart" });
    }
  });

  // Add to cart endpoint (used by frontend)
  app.post("/api/cart", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { cardId, quantity = 1 } = req.body;

      console.log(`Adding to cart: userId=${userId}, cardId=${cardId}, quantity=${quantity}`);

      // Validate input
      if (!cardId || typeof cardId !== 'number') {
        console.log("Invalid cardId:", cardId);
        return res.status(400).json({ error: "Valid card ID is required" });
      }

      // Check if card exists and is for sale
      const card = await storage.getMarketplaceCard(cardId);
      console.log("Found card:", card ? `${card.cardName} (forSale: ${card.forSale})` : "null");
      
      if (!card || !card.forSale) {
        return res.status(404).json({ error: "Card not available for purchase" });
      }

      // Check if buyer is not the seller
      if (card.userId === userId) {
        console.log("User trying to add own card to cart");
        return res.status(400).json({ error: "Cannot add your own card to cart" });
      }

      const cartItem = await storage.addToCart(userId, cardId, quantity);
      console.log("Cart item added successfully:", cartItem);
      res.json(cartItem);
    } catch (error: any) {
      console.error("Add to cart error:", error);
      res.status(500).json({ error: "Failed to add item to cart" });
    }
  });

  app.post("/api/cart/items", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { cardId, quantity = 1 } = req.body;

      // Check if card exists and is for sale
      const card = await storage.getMarketplaceCard(cardId);
      if (!card || !card.forSale) {
        return res.status(404).json({ error: "Card not available for purchase" });
      }

      // Check if buyer is not the seller
      if (card.userId === userId) {
        return res.status(400).json({ error: "Cannot add your own card to cart" });
      }

      const cartItem = await storage.addToCart(userId, cardId, quantity);
      res.json(cartItem);
    } catch (error: any) {
      console.error("Add to cart error:", error);
      res.status(500).json({ error: "Failed to add item to cart" });
    }
  });

  app.patch("/api/cart/items/:itemId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const itemId = parseInt(req.params.itemId);
      const { quantity } = req.body;

      const updatedItem = await storage.updateCartItem(userId, itemId, quantity);
      res.json(updatedItem);
    } catch (error: any) {
      console.error("Update cart item error:", error);
      res.status(500).json({ error: "Failed to update cart item" });
    }
  });

  app.delete("/api/cart/items/:itemId", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const itemId = parseInt(req.params.itemId);

      await storage.removeFromCart(userId, itemId);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Remove from cart error:", error);
      res.status(500).json({ error: "Failed to remove item from cart" });
    }
  });

  app.delete("/api/cart", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.clearCart(userId);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Clear cart error:", error);
      res.status(500).json({ error: "Failed to clear cart" });
    }
  });

  // Merchant Balance API Routes
  
  // Get merchant balance and overview
  app.get("/api/merchant/balance", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const balance = await storage.getMerchantBalance(userId);
      const recentTransactions = await storage.getBalanceTransactions(userId, 10);
      
      res.json({
        balance,
        recentTransactions,
        summary: {
          availableForPayout: Number(balance.availableBalance),
          pendingFromSales: Number(balance.pendingBalance),
          lifetimeEarnings: Number(balance.totalEarnings),
          totalWithdrawn: Number(balance.totalPayouts)
        }
      });
    } catch (error: any) {
      console.error("Get merchant balance error:", error);
      res.status(500).json({ error: "Failed to fetch balance information" });
    }
  });

  // Get balance transaction history
  app.get("/api/merchant/transactions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = parseInt(req.query.limit as string) || 50;
      const transactions = await storage.getBalanceTransactions(userId, limit);
      res.json(transactions);
    } catch (error: any) {
      console.error("Get transactions error:", error);
      res.status(500).json({ error: "Failed to fetch transaction history" });
    }
  });



  // Manual payout system - all requests require admin processing
  app.post("/api/merchant/payout", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { amount, payoutMethod, payoutDetails } = req.body;

      // Validate input
      if (!amount || amount <= 0) {
        return res.status(400).json({ error: "Invalid payout amount" });
      }

      if (amount < 10) {
        return res.status(400).json({ error: "Minimum payout amount is $10.00" });
      }

      if (!payoutMethod) {
        return res.status(400).json({ error: "Payout method is required" });
      }

      if (!payoutDetails) {
        return res.status(400).json({ error: "Payout details are required" });
      }

      // Get merchant balance to verify available funds
      const balance = await storage.getMerchantBalance(userId);
      if (Number(balance.availableBalance) < amount) {
        return res.status(400).json({ 
          error: "Insufficient available balance",
          availableBalance: balance.availableBalance
        });
      }

      // Create payout request - all payouts are now manual
      const payoutRequest = await storage.createPayoutRequest({
        userId,
        amount: amount.toFixed(2),
        payoutMethod,
        payoutDetails
      });

      res.json({
        success: true,
        payoutRequest,
        message: `Payout request for $${amount.toFixed(2)} has been submitted and will be processed manually within 1-3 business days.`
      });

    } catch (error: any) {
      console.error("Payout request error:", error);
      res.status(400).json({ error: error.message || "Failed to process payout request" });
    }
  });

  // Get payout requests
  app.get("/api/merchant/payouts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const status = req.query.status as string;
      const payouts = await storage.getPayoutRequests(userId, status);
      res.json(payouts);
    } catch (error: any) {
      console.error("Get payouts error:", error);
      res.status(500).json({ error: "Failed to fetch payout requests" });
    }
  });

  // Admin middleware - check if user is admin (ID: 20999260)
  const isAdmin = (req: any, res: any, next: any) => {
    if (!req.isAuthenticated() || !req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    
    const userId = req.user.claims.sub;
    if (userId !== "20999260") {
      return res.status(403).json({ error: "Admin access required" });
    }
    
    next();
  };

  // Admin: Get all payout requests (for platform administrators)
  app.get("/api/admin/payouts", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const status = req.query.status as string;
      const payouts = await storage.getAllPayoutRequests(status);
      res.json(payouts);
    } catch (error: any) {
      console.error("Get admin payouts error:", error);
      res.status(500).json({ error: "Failed to fetch payout requests" });
    }
  });

  // Admin: Process payout request
  app.patch("/api/admin/payouts/:payoutId/process", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const payoutId = parseInt(req.params.payoutId);
      const processedPayout = await storage.processPayoutRequest(payoutId);
      res.json({
        success: true,
        payout: processedPayout,
        message: "Payout has been processed successfully"
      });
    } catch (error: any) {
      console.error("Process payout error:", error);
      res.status(400).json({ error: error.message || "Failed to process payout" });
    }
  });

  // Admin: Add product manually
  app.post("/api/admin/products", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const {
        cardName,
        setName,
        game,
        condition,
        quantity,
        estimatedValue,
        salePrice,
        rarity,
        description,
        forSale,
        categoryId,
        cardImage
      } = req.body;

      // Validate required fields
      if (!cardName || !game || !condition || !quantity) {
        return res.status(400).json({ 
          error: "Card name, game, condition, and quantity are required" 
        });
      }

      // Find or create card set if setName is provided
      let cardSetId = null;
      if (setName) {
        const cardSet = await storage.findOrCreateCardSet(setName, game, categoryId);
        cardSetId = cardSet.id;
      }

      // Create the product as admin user
      const adminUserId = "20999260";
      const productData = {
        userId: adminUserId,
        cardName,
        setName: setName || null,
        game,
        condition,
        quantity: parseInt(quantity.toString()),
        estimatedValue: estimatedValue ? Math.round(estimatedValue * 100) : null, // Convert to cents
        salePrice: salePrice ? Math.round(salePrice * 100) : null, // Convert to cents
        rarity: rarity || null,
        description: description || null,
        forSale: forSale || false,
        cardSetId,
        cardImage: cardImage || null
      };

      const newProduct = await storage.addUserCard(productData);
      
      res.json({
        success: true,
        product: newProduct,
        message: "Product added successfully"
      });
    } catch (error: any) {
      console.error("Admin add product error:", error);
      res.status(500).json({ error: "Failed to add product" });
    }
  });

  // Admin: Create new category
  app.post("/api/admin/categories", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Category name is required" });
      }

      const categoryData = {
        name,
        description: description || null
      };

      const newCategory = await storage.createCategory(categoryData);
      
      res.json({
        success: true,
        category: newCategory,
        message: "Category created successfully"
      });
    } catch (error: any) {
      console.error("Admin create category error:", error);
      res.status(500).json({ error: "Failed to create category" });
    }
  });

  // Admin: Get all products from all users
  app.get("/api/admin/products", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const products = await storage.getAllMarketplaceCards();
      res.json(products);
    } catch (error: any) {
      console.error("Admin get products error:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // Admin: Get all users
  app.get("/api/admin/users", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      const usersWithStats = await Promise.all(users.map(async (user) => {
        const userCards = await storage.getUserCards(user.id);
        const sellerInfo = await storage.getSellerInfo(user.id);
        return {
          ...user,
          totalCards: userCards.length,
          cardsForSale: userCards.filter(card => card.forSale).length,
          totalSales: sellerInfo?.totalSales || 0,
          rating: sellerInfo?.rating || 0,
          reviewCount: sellerInfo?.reviewCount || 0
        };
      }));
      res.json(usersWithStats);
    } catch (error: any) {
      console.error("Admin get users error:", error);
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // Admin: Get analytics data
  app.get("/api/admin/analytics", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const [users, products, purchases] = await Promise.all([
        storage.getAllUsers(),
        storage.getAllMarketplaceCards(),
        storage.getSellerOrders("all", undefined) // Get all orders
      ]);

      const totalRevenue = purchases.reduce((sum, purchase) => sum + (purchase.purchasePrice || 0), 0);
      const avgOrderValue = purchases.length > 0 ? totalRevenue / purchases.length : 0;
      
      const gameDistribution = products.reduce((acc, product) => {
        const game = product.game || 'Unknown';
        acc[game] = (acc[game] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const conditionDistribution = products.reduce((acc, product) => {
        const condition = product.condition || 'Unknown';
        acc[condition] = (acc[condition] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Monthly sales data for the last 6 months
      const now = new Date();
      const monthlySales = [];
      for (let i = 5; i >= 0; i--) {
        const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        
        const monthSales = purchases.filter(p => {
          const purchaseDate = new Date(p.createdAt);
          return purchaseDate >= month && purchaseDate < nextMonth;
        });
        
        monthlySales.push({
          month: month.toLocaleDateString('en-US', { year: 'numeric', month: 'short' }),
          sales: monthSales.length,
          revenue: monthSales.reduce((sum, p) => sum + (p.purchasePrice || 0), 0)
        });
      }

      res.json({
        overview: {
          totalUsers: users.length,
          totalProducts: products.length,
          totalOrders: purchases.length,
          totalRevenue: totalRevenue / 100, // Convert to dollars
          avgOrderValue: avgOrderValue / 100,
          productsForSale: products.filter(p => p.forSale).length
        },
        distributions: {
          games: gameDistribution,
          conditions: conditionDistribution
        },
        trends: {
          monthlySales
        }
      });
    } catch (error: any) {
      console.error("Admin analytics error:", error);
      res.status(500).json({ error: "Failed to fetch analytics data" });
    }
  });

  // Admin: Update user status
  app.patch("/api/admin/users/:userId", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const userId = req.params.userId;
      const { storeName, isActive } = req.body;
      
      const updates: any = {};
      if (storeName !== undefined) updates.storeName = storeName;
      
      // For now, we'll just update the store name as that's what we have in the schema
      if (storeName) {
        const user = await storage.updateUserStoreName(userId, storeName);
        res.json(user);
      } else {
        res.json({ success: true, message: "User updated successfully" });
      }
    } catch (error: any) {
      console.error("Admin update user error:", error);
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  // Admin: Bulk product operations
  app.patch("/api/admin/products/bulk", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { action, productIds } = req.body;

      if (!Array.isArray(productIds) || productIds.length === 0) {
        return res.status(400).json({ error: "Product IDs array is required" });
      }

      let successCount = 0;
      const results = [];

      for (const productId of productIds) {
        try {
          switch (action) {
            case 'delete':
              const deleted = await storage.deleteUserCard(productId, "admin");
              if (deleted) {
                successCount++;
                results.push({ productId, status: 'deleted' });
              } else {
                results.push({ productId, status: 'failed', error: 'Not found' });
              }
              break;
              
            case 'approve':
              await storage.updateUserCard(productId, { forSale: true });
              successCount++;
              results.push({ productId, status: 'approved' });
              break;
              
            case 'hide':
              await storage.updateUserCard(productId, { forSale: false });
              successCount++;
              results.push({ productId, status: 'hidden' });
              break;
              
            default:
              results.push({ productId, status: 'failed', error: 'Invalid action' });
          }
        } catch (error) {
          results.push({ productId, status: 'failed', error: error.message });
        }
      }

      res.json({
        success: true,
        message: `${successCount} out of ${productIds.length} products processed successfully`,
        results,
        action
      });
    } catch (error: any) {
      console.error("Admin bulk product operation error:", error);
      res.status(500).json({ error: "Failed to process bulk operation" });
    }
  });

  // Admin: Get individual product
  app.get("/api/admin/products/:productId", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const product = await storage.getMarketplaceCard(productId);
      
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      
      // Convert cents to dollars for API response
      const response = {
        ...product,
        estimatedValue: product.estimatedValue ? product.estimatedValue / 100 : 0,
        salePrice: product.salePrice ? product.salePrice / 100 : 0,
        notes: product.description || "",
        rarity: product.rarity || "",
        cardNumber: product.cardNumber || "",
      };
      
      res.json(response);
    } catch (error: any) {
      console.error("Admin get product error:", error);
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });

  // Admin: Update product
  app.patch("/api/admin/products/:productId", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const updates = req.body;

      // Convert price fields to cents if they exist
      if (updates.estimatedValue !== undefined) {
        updates.estimatedValue = updates.estimatedValue ? Math.round(updates.estimatedValue * 100) : null;
      }
      if (updates.salePrice !== undefined) {
        updates.salePrice = updates.salePrice ? Math.round(updates.salePrice * 100) : null;
      }

      // Handle image updates
      if (updates.primaryImage) {
        updates.cardImage = updates.primaryImage;
      }

      // Remove non-database fields before updating
      const { images, primaryImage, ...dbUpdates } = updates;

      const updatedProduct = await storage.updateUserCard(productId, dbUpdates);
      
      // Clear image cache if cardImage was updated
      if (dbUpdates.cardImage !== undefined) {
        const { ProductionCache } = await import('./infrastructure/ProductionCache');
        const cache = ProductionCache.getInstance();
        const cacheKey = `card_image:${productId}`;
        await cache.delete(cacheKey);
      }
      
      res.json({
        success: true,
        product: updatedProduct,
        message: "Product updated successfully"
      });
    } catch (error: any) {
      console.error("Admin update product error:", error);
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  // Admin: Upload product image
  app.post("/api/admin/products/:productId/images", isAuthenticated, isAdmin, upload.single('image'), async (req: any, res) => {
    try {
      const productId = parseInt(req.params.productId);
      
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      // Convert image to base64
      const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      
      // Update product with new image
      await storage.updateUserCard(productId, { cardImage: base64Image });
      
      // Clear image cache and set new cache entry with updated timestamp
      const { ProductionCache } = await import('./infrastructure/ProductionCache');
      const cache = ProductionCache.getInstance();
      const cacheKey = `card_image:${productId}`;
      await cache.delete(cacheKey);
      
      // Cache the new image with fresh timestamp for proper browser cache busting
      if (base64Image) {
        let mimeType = 'image/jpeg';
        let base64Data = base64Image;
        
        if (base64Image.startsWith('data:')) {
          const [header, data] = base64Image.split(',');
          mimeType = header.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
          base64Data = data;
        }
        
        await cache.set(cacheKey, {
          data: base64Data,
          mimeType: mimeType,
          timestamp: Date.now()
        }, 1800);
      }
      
      res.json({
        success: true,
        imageUrl: base64Image,
        message: "Image uploaded successfully"
      });
    } catch (error: any) {
      console.error("Image upload error:", error);
      res.status(500).json({ error: "Failed to upload image" });
    }
  });

  // Admin: Delete product image
  app.delete("/api/admin/products/:productId/images", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const productId = parseInt(req.params.productId);
      
      // Remove image from product
      await storage.updateUserCard(productId, { cardImage: null });
      
      // Clear image cache completely for deleted images
      const { ProductionCache } = await import('./infrastructure/ProductionCache');
      const cache = ProductionCache.getInstance();
      const cacheKey = `card_image:${productId}`;
      await cache.delete(cacheKey);
      
      // Also clear any browser cache by setting a "deleted" marker with timestamp
      await cache.set(cacheKey, {
        deleted: true,
        timestamp: Date.now()
      }, 300); // Short TTL for deletion marker
      
      res.json({
        success: true,
        message: "Image deleted successfully"
      });
    } catch (error: any) {
      console.error("Image delete error:", error);
      res.status(500).json({ error: "Failed to delete image" });
    }
  });

  // Admin: Delete product
  app.delete("/api/admin/products/:productId", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const adminUserId = "20999260";

      const deleted = await storage.deleteUserCard(productId, adminUserId);
      
      if (deleted) {
        // Clear all product-related caches aggressively
        const { ProductionCache } = await import('./infrastructure/ProductionCache');
        const { CacheManager } = await import('./infrastructure/CacheManager');
        const cache = ProductionCache.getInstance();
        const cacheManager = CacheManager.getInstance();
        
        // Clear specific product cache
        await cache.delete(`card_image:${productId}`);
        await cache.delete(`product:${productId}`);
        await cache.delete(`marketplace:card:${productId}`);
        
        // Clear all general product caches
        await cache.delete('marketplace_cards');
        await cache.delete('marketplace:listed_cards_v3');
        await cache.delete('all_cards');
        await cache.delete('admin_products');
        await cache.delete('user_cards');
        
        // Clear all marketplace and card-related caches
        const cacheKeys = [
          'marketplace_cards', 'marketplace:listed_cards_v3', 'all_cards', 'admin_products',
          'user_cards', 'cards_data', 'product_list', 'inventory_data', 'listing_data'
        ];
        
        for (const key of cacheKeys) {
          await cache.delete(key);
        }
        
        // Clear CacheManager caches
        cacheManager.clear('query');
        cacheManager.clear('result');
        
        // Force cache invalidation by clearing the fallback cache entirely
        await cache.flush();
        
        res.json({
          success: true,
          message: "Product deleted successfully"
        });
      } else {
        res.status(404).json({ error: "Product not found" });
      }
    } catch (error: any) {
      console.error("Admin delete product error:", error);
      res.status(500).json({ error: "Failed to delete product" });
    }
  });

  // Store name management endpoints
  app.get("/api/user/store-name/check", isAuthenticated, async (req: any, res) => {
    try {
      const { storeName } = req.query;
      const userId = req.user.claims.sub;
      
      if (!storeName || typeof storeName !== 'string') {
        return res.status(400).json({ error: "Store name is required" });
      }

      const isAvailable = await storage.checkStoreNameAvailability(storeName, userId);
      res.json({ available: isAvailable });
    } catch (error: any) {
      console.error("Check store name error:", error);
      res.status(500).json({ error: "Failed to check store name availability" });
    }
  });

  app.patch("/api/user/store-name", isAuthenticated, async (req: any, res) => {
    try {
      const { storeName } = req.body;
      const userId = req.user.claims.sub;
      
      if (!storeName || typeof storeName !== 'string') {
        return res.status(400).json({ error: "Store name is required" });
      }

      // Check if user already has a store name set
      const currentUser = await storage.getUser(userId);
      if (currentUser?.storeName) {
        return res.status(400).json({ 
          error: "Store name has already been set and cannot be changed" 
        });
      }

      // Validate store name format
      const storeNameRegex = /^[a-zA-Z0-9_-]{3,30}$/;
      if (!storeNameRegex.test(storeName)) {
        return res.status(400).json({ 
          error: "Store name must be 3-30 characters and contain only letters, numbers, hyphens, and underscores" 
        });
      }

      const updatedUser = await storage.updateUserStoreName(userId, storeName);
      res.json({
        success: true,
        user: updatedUser,
        message: "Store name set successfully"
      });
    } catch (error: any) {
      console.error("Update store name error:", error);
      if (error.message === "Store name is already taken") {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: "Failed to set store name" });
      }
    }
  });

  const server = createServer(app);
  return server;
}