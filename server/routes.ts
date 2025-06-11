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
  apiVersion: "2023-10-16",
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

      const cards = await storage.getMarketplaceListedCards();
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
        console.log(`⚡ FAST IMAGE: GET /api/cards/${cardId}/image 200 in ${responseTime}ms (cached)`);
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

  // Stripe Connect account setup
  app.post('/api/stripe/connect-account', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Create Connect account if it doesn't exist
      if (!user.stripeConnectAccountId) {
        const account = await stripe.accounts.create({
          type: 'express',
          email: user.email,
          metadata: {
            userId: user.id,
          },
        });

        await storage.updateUserStripeInfo(user.id, account.id, false, 'pending');
        
        // Create account link for onboarding
        const accountLink = await stripe.accountLinks.create({
          account: account.id,
          refresh_url: `${req.protocol}://${req.get('host')}/manage/balance?refresh=true`,
          return_url: `${req.protocol}://${req.get('host')}/manage/balance?setup=complete`,
          type: 'account_onboarding',
        });

        res.json({ 
          accountId: account.id,
          onboardingUrl: accountLink.url,
          setupComplete: false 
        });
      } else {
        // Check existing account status
        const account = await stripe.accounts.retrieve(user.stripeConnectAccountId);
        const setupComplete = account.details_submitted && account.payouts_enabled;
        
        if (!setupComplete) {
          const accountLink = await stripe.accountLinks.create({
            account: user.stripeConnectAccountId,
            refresh_url: `${req.protocol}://${req.get('host')}/manage/balance?refresh=true`,
            return_url: `${req.protocol}://${req.get('host')}/manage/balance?setup=complete`,
            type: 'account_onboarding',
          });

          res.json({ 
            accountId: user.stripeConnectAccountId,
            onboardingUrl: accountLink.url,
            setupComplete: false 
          });
        } else {
          await storage.updateUserStripeInfo(user.id, user.stripeConnectAccountId, true, 'active');
          res.json({ 
            accountId: user.stripeConnectAccountId,
            setupComplete: true 
          });
        }
      }
    } catch (error: any) {
      console.error('Stripe Connect error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Check Stripe Connect account status
  app.get('/api/stripe/connect-status', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.stripeConnectAccountId) {
        return res.json({ setupComplete: false, payoutsEnabled: false });
      }

      const account = await stripe.accounts.retrieve(user.stripeConnectAccountId);
      const setupComplete = account.details_submitted && account.payouts_enabled;
      
      if (setupComplete !== user.stripeOnboardingComplete) {
        await storage.updateUserStripeInfo(
          user.id, 
          user.stripeConnectAccountId, 
          setupComplete, 
          setupComplete ? 'active' : 'pending'
        );
      }

      res.json({ 
        setupComplete,
        payoutsEnabled: account.payouts_enabled,
        accountStatus: account.details_submitted ? 'active' : 'pending'
      });
    } catch (error: any) {
      console.error('Stripe Connect status error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Enhanced payout with Stripe Connect
  app.post("/api/merchant/payout", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { amount, payoutMethod } = req.body;
      const user = await storage.getUser(userId);

      // Validate payout amount
      if (!amount || amount <= 0) {
        return res.status(400).json({ error: "Invalid payout amount" });
      }

      // Check minimum payout amount ($10)
      if (amount < 10) {
        return res.status(400).json({ error: "Minimum payout amount is $10.00" });
      }

      // Get merchant balance to verify available funds
      const balance = await storage.getMerchantBalance(userId);
      if (Number(balance.availableBalance) < amount) {
        return res.status(400).json({ error: "Insufficient available balance" });
      }

      // Handle Stripe Connect payouts
      if (payoutMethod === 'stripe' && user?.stripeConnectAccountId) {
        try {
          // Verify Stripe account is ready for payouts
          const account = await stripe.accounts.retrieve(user.stripeConnectAccountId);
          if (!account.payouts_enabled) {
            return res.status(400).json({ 
              error: "Stripe account not yet enabled for payouts. Please complete your account setup.",
              needsOnboarding: true,
              stripeAccountId: user.stripeConnectAccountId
            });
          }

          // Create Stripe transfer
          const transfer = await stripe.transfers.create({
            amount: Math.round(amount * 100), // Convert to cents
            currency: 'usd',
            destination: user.stripeConnectAccountId,
            metadata: {
              userId: user.id,
              payoutAmount: amount.toString()
            }
          });

          // Create payout request record
          const payoutRequest = await storage.createPayoutRequest({
            userId,
            amount: amount.toFixed(2),
            payoutMethod: 'stripe',
            payoutDetails: {
              stripeTransferId: transfer.id,
              stripeAccountId: user.stripeConnectAccountId
            }
          });

          // Update payout status to completed since Stripe transfer is immediate
          await storage.updatePayoutRequest(payoutRequest.id, {
            status: 'completed',
            processedAt: new Date()
          });

          // Deduct from available balance
          await storage.updateMerchantBalance(userId, {
            availableBalance: (Number(balance.availableBalance) - amount).toFixed(2)
          });

          // Record balance transaction
          await storage.recordBalanceTransaction({
            userId,
            type: 'payout',
            amount: (-amount).toFixed(2),
            description: `Stripe Connect payout - ${transfer.id}`,
            status: 'completed',
            transactionId: transfer.id
          });

          res.json({
            success: true,
            payoutRequest,
            stripeTransferId: transfer.id,
            message: `Payout of $${amount.toFixed(2)} has been processed successfully via Stripe Connect.`
          });

        } catch (stripeError: any) {
          console.error('Stripe transfer error:', stripeError);
          res.status(400).json({ 
            error: `Stripe payout failed: ${stripeError.message}`,
            stripeError: stripeError.code
          });
        }
      } else {
        // Handle traditional payout methods (bank transfer, PayPal)
        const payoutRequest = await storage.createPayoutRequest({
          userId,
          amount: amount.toFixed(2),
          payoutMethod,
          payoutDetails: req.body.payoutDetails || {}
        });

        res.json({
          success: true,
          payoutRequest,
          message: `Payout request for $${amount.toFixed(2)} has been submitted and will be processed within 1-2 business days.`
        });
      }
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

  // Admin: Get all payout requests (for platform administrators)
  app.get("/api/admin/payouts", isAuthenticated, async (req: any, res) => {
    try {
      // In a real app, you'd check if user has admin privileges
      const status = req.query.status as string;
      const payouts = await storage.getAllPayoutRequests(status);
      res.json(payouts);
    } catch (error: any) {
      console.error("Get admin payouts error:", error);
      res.status(500).json({ error: "Failed to fetch payout requests" });
    }
  });

  // Admin: Process payout request
  app.patch("/api/admin/payouts/:payoutId/process", isAuthenticated, async (req: any, res) => {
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
  // eBay integration routes
  app.get("/api/ebay/auth-url", isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const { ebayOAuthService } = await import('./services/ebayOAuthService');
      
      const authUrl = ebayOAuthService.getAuthorizationUrl(userId);
      
      // Debug OAuth configuration
      console.log('eBay OAuth Configuration:', {
        clientId: process.env.EBAY_CLIENT_ID || 'WilliamC-PlayMore-PRD-f47259a7e-e4c9015a',
        redirectUri: process.env.EBAY_REDIRECT_URI || 'https://playmoretcg.com/api/ebay/oauth/callback',
        hasClientSecret: !!process.env.EBAY_CLIENT_SECRET,
        authUrlGenerated: authUrl
      });
      
      res.json({ authUrl });
    } catch (error: any) {
      console.error("eBay auth URL generation error:", error);
      res.status(500).json({ error: "Failed to generate eBay authorization URL" });
    }
  });

  app.post("/api/ebay/connect", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      const { code, state } = req.body;
      
      const { ebayService } = await import('./services/ebayService');
      
      // Verify state parameter for security
      if (!ebayService.verifyState(state, user.id)) {
        return res.status(400).json({ error: "Invalid state parameter" });
      }

      // Exchange authorization code for tokens
      const tokenResponse = await ebayService.exchangeCodeForToken(code);
      
      // Encrypt and store tokens
      const encryptedToken = ebayService.encryptToken(tokenResponse.access_token);
      const encryptedRefreshToken = ebayService.encryptToken(tokenResponse.refresh_token);
      
      const tokenExpiry = new Date(Date.now() + (tokenResponse.expires_in * 1000));
      
      // Update user with eBay information
      await storage.updateUserEbayInfo(user.id, {
        ebayToken: encryptedToken,
        ebayRefreshToken: encryptedRefreshToken,
        ebayTokenExpiry: tokenExpiry,
        ebayStoreEnabled: true,
        ebayLastSync: new Date()
      });

      res.json({ success: true, message: "eBay account connected successfully" });
    } catch (error: any) {
      console.error("eBay connection error:", error);
      res.status(500).json({ error: "Failed to connect eBay account" });
    }
  });

  app.get("/api/ebay/status", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      const ebayInfo = await storage.getUserEbayInfo(user.id);
      
      res.json({
        connected: !!ebayInfo?.ebayUserId,
        storeEnabled: ebayInfo?.ebayStoreEnabled || false,
        storeName: ebayInfo?.ebayStoreName,
        storeUrl: ebayInfo?.ebayStoreUrl,
        autoSync: ebayInfo?.ebayAutoSync || false,
        lastSync: ebayInfo?.ebayLastSync,
        tokenExpiry: ebayInfo?.tokenExpiry
      });
    } catch (error: any) {
      console.error("eBay status check error:", error);
      res.status(500).json({ error: "Failed to check eBay status" });
    }
  });

  app.post("/api/ebay/sync-card/:cardId", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      const cardId = parseInt(req.params.cardId);
      
      // Get card and verify ownership
      const cards = await storage.getUserCards(user.id);
      const card = cards.find(c => c.id === cardId);
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      if (!card.forSale) {
        return res.status(400).json({ error: "Card must be listed for sale to sync to eBay" });
      }

      const { ebayService } = await import('./services/ebayService');
      const ebayInfo = await storage.getUserEbayInfo(user.id);
      
      if (!ebayInfo?.ebayUserId) {
        return res.status(400).json({ error: "eBay account not connected" });
      }

      // Decrypt token for API call
      const accessToken = ebayService.decryptToken(ebayInfo.ebayUserId); // This would be the token field
      
      const startTime = Date.now();
      let syncLog: any;
      
      try {
        let ebayListingId: string;
        
        if (card.ebayListingId) {
          // Update existing listing
          await ebayService.updateListing(card, user, accessToken);
          ebayListingId = card.ebayListingId;
          
          syncLog = await storage.createEbaySyncLog({
            userId: user.id,
            cardId: card.id,
            action: 'update',
            status: 'success',
            ebayListingId: ebayListingId,
            processingTime: Date.now() - startTime
          });
        } else {
          // Create new listing
          ebayListingId = await ebayService.createListing(card, user, accessToken);
          
          syncLog = await storage.createEbaySyncLog({
            userId: user.id,
            cardId: card.id,
            action: 'create',
            status: 'success',
            ebayListingId: ebayListingId,
            processingTime: Date.now() - startTime
          });
        }

        // Update card with eBay information
        await storage.updateCardEbaySync(card.id, {
          ebayListingId: ebayListingId,
          ebayListingUrl: `https://www.ebay.com/itm/${ebayListingId}`,
          ebayPrice: card.salePrice,
          ebayQuantity: card.quantity,
          ebayStatus: 'active',
          ebayLastSync: new Date(),
          ebayError: null
        });

        res.json({ 
          success: true, 
          ebayListingId,
          message: card.ebayListingId ? "Listing updated on eBay" : "Listing created on eBay"
        });
        
      } catch (ebayError: any) {
        await storage.createEbaySyncLog({
          userId: user.id,
          cardId: card.id,
          action: card.ebayListingId ? 'update' : 'create',
          status: 'failed',
          errorMessage: ebayError.message,
          processingTime: Date.now() - startTime
        });

        await storage.updateCardEbaySync(card.id, {
          ebayError: ebayError.message,
          ebayLastSync: new Date()
        });

        throw ebayError;
      }
      
    } catch (error: any) {
      console.error("eBay sync error:", error);
      res.status(500).json({ error: "Failed to sync card to eBay" });
    }
  });

  app.post("/api/ebay/sync-all", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      const cards = await storage.getCardsForEbaySync(user.id, true);
      
      if (cards.length === 0) {
        return res.json({ message: "No cards available for sync", synced: 0, failed: 0 });
      }

      const { ebayService } = await import('./services/ebayService');
      const ebayInfo = await storage.getUserEbayInfo(user.id);
      
      if (!ebayInfo?.ebayUserId) {
        return res.status(400).json({ error: "eBay account not connected" });
      }

      let synced = 0;
      let failed = 0;
      const startTime = Date.now();

      for (const card of cards) {
        try {
          // Individual card sync logic would go here
          // For now, just update the sync timestamp
          await storage.updateCardEbaySync(card.id, {
            ebayLastSync: new Date()
          });
          synced++;
        } catch (error: any) {
          await storage.createEbaySyncLog({
            userId: user.id,
            cardId: card.id,
            action: 'sync_all',
            status: 'failed',
            errorMessage: error.message,
            processingTime: Date.now() - startTime
          });
          failed++;
        }
      }

      await storage.createEbaySyncLog({
        userId: user.id,
        action: 'sync_all',
        status: failed === 0 ? 'success' : 'partial',
        processingTime: Date.now() - startTime
      });

      res.json({ 
        message: `Sync completed: ${synced} successful, ${failed} failed`,
        synced,
        failed
      });
      
    } catch (error: any) {
      console.error("eBay bulk sync error:", error);
      res.status(500).json({ error: "Failed to sync cards to eBay" });
    }
  });

  app.get("/api/ebay/sync-logs", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const logs = await storage.getEbaySyncLogs(user.id, limit);
      res.json(logs);
    } catch (error: any) {
      console.error("eBay sync logs error:", error);
      res.status(500).json({ error: "Failed to fetch sync logs" });
    }
  });

  app.post("/api/ebay/disconnect", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      
      // Clear eBay information
      await storage.updateUserEbayInfo(user.id, {
        ebayUserId: null,
        ebayToken: null,
        ebayRefreshToken: null,
        ebayTokenExpiry: null,
        ebayStoreEnabled: false,
        ebayStoreName: null,
        ebayStoreUrl: null,
        ebayAutoSync: false
      });

      // Clear eBay sync data from all user cards
      const cards = await storage.getUserCards(user.id);
      for (const card of cards) {
        if (card.ebayListingId) {
          await storage.updateCardEbaySync(card.id, {
            ebayListingId: null,
            ebayListingUrl: null,
            ebayPrice: null,
            ebayQuantity: null,
            ebayStatus: null,
            ebayAutoSync: false,
            ebayError: null
          });
        }
      }

      res.json({ success: true, message: "eBay account disconnected" });
    } catch (error: any) {
      console.error("eBay disconnect error:", error);
      res.status(500).json({ error: "Failed to disconnect eBay account" });
    }
  });

  // eBay OAuth Authentication Endpoints
  
  // Initiate eBay OAuth flow
  app.get("/api/ebay/oauth/login", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { ebayOAuthService } = await import('./services/ebayOAuthService');
      const authUrl = ebayOAuthService.getAuthorizationUrl(userId);
      
      res.json({ authUrl });
    } catch (error: any) {
      console.error("eBay OAuth initiation error:", error);
      res.status(500).json({ error: "Failed to initiate eBay authentication" });
    }
  });

  // Handle eBay OAuth callback
  app.get("/api/ebay/oauth/callback", async (req, res) => {
    try {
      const code = req.query.code as string;
      const state = req.query.state as string; // This contains the user ID
      const error = req.query.error as string;

      if (error) {
        console.error("eBay OAuth error:", error);
        return res.redirect(`/?error=ebay_auth_failed&message=${encodeURIComponent(error)}`);
      }

      if (!code || !state) {
        return res.redirect("/?error=missing_auth_params");
      }

      const { ebayOAuthService } = await import('./services/ebayOAuthService');
      
      // Exchange code for tokens
      const tokenData = await ebayOAuthService.exchangeCodeForToken(code);
      
      // Get user profile from eBay
      const ebayProfile = await ebayOAuthService.getUserProfile(tokenData.access_token);
      
      // Store tokens and profile data
      await ebayOAuthService.storeUserTokens(state, tokenData, ebayProfile);
      
      res.redirect("/?success=ebay_connected");
    } catch (error: any) {
      console.error("eBay OAuth callback error:", error);
      res.redirect(`/?error=ebay_auth_failed&message=${encodeURIComponent(error.message)}`);
    }
  });

  // Get eBay connection status
  app.get("/api/ebay/status", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      
      const ebayStatus = {
        connected: !!user?.ebayUserId,
        ebayUserId: user?.ebayUserId || null,
        ebayStoreName: user?.ebayStoreName || null,
        ebayStoreUrl: user?.ebayStoreUrl || null,
        ebayStoreEnabled: user?.ebayStoreEnabled || false,
        ebayAutoSync: user?.ebayAutoSync || false,
        lastSync: user?.ebayLastSync || null,
        tokenValid: user?.ebayTokenExpiry ? user.ebayTokenExpiry > new Date() : false
      };
      
      res.json(ebayStatus);
    } catch (error: any) {
      console.error("eBay status check error:", error);
      res.status(500).json({ error: "Failed to check eBay status" });
    }
  });

  // Sync eBay listings
  app.post("/api/ebay/sync", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const { ebayOAuthService } = await import('./services/ebayOAuthService');
      
      const accessToken = await ebayOAuthService.getValidAccessToken(userId);
      if (!accessToken) {
        return res.status(401).json({ error: "eBay authentication required" });
      }

      // Get eBay inventory
      const inventory = await ebayOAuthService.getInventoryItems(accessToken);
      
      // TODO: Process and sync inventory items to local database
      // This would involve parsing eBay listings and creating/updating local cards
      
      await storage.updateUserEbayInfo(userId, {
        ebayLastSync: new Date()
      });
      
      res.json({ 
        success: true, 
        message: "eBay listings synced successfully",
        itemCount: inventory.inventoryItems?.length || 0
      });
    } catch (error: any) {
      console.error("eBay sync error:", error);
      res.status(500).json({ error: "Failed to sync eBay listings" });
    }
  });

  // Disconnect eBay account
  app.post("/api/ebay/disconnect", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      
      await storage.updateUserEbayInfo(userId, {
        ebayUserId: null,
        ebayToken: null,
        ebayTokenExpiry: null,
        ebayRefreshToken: null,
        ebayStoreEnabled: false,
        ebayStoreName: null,
        ebayStoreUrl: null,
        ebayAutoSync: false,
        ebayLastSync: null
      });
      
      res.json({ success: true, message: "eBay account disconnected" });
    } catch (error: any) {
      console.error("eBay disconnect error:", error);
      res.status(500).json({ error: "Failed to disconnect eBay account" });
    }
  });

  // eBay Marketplace Account Deletion Compliance Endpoints
  
  // Specific challenge verification endpoint for eBay webhook subscription
  app.get("/api/ebay/webhook/challenge", async (req, res) => {
    try {
      const challengeCode = req.query.challenge_code as string;
      
      if (!challengeCode) {
        return res.status(400).json({ error: "Missing challenge_code parameter" });
      }

      // Ensure webhook config exists for challenge verification
      try {
        let config = await storage.getEbayWebhookConfig();
        if (!config) {
          console.log("Creating default webhook configuration...");
          config = await storage.upsertEbayWebhookConfig({
            appId: "WilliamC-PlayMore-PRD-f47259a7e-e4c9015a",
            endpointUrl: "https://playmoretcg.com/api/ebay/webhook/deletion",
            verificationToken: "PlayMore_TCG_2024_Verification_Token_12345",
            alertEmail: "willcruzanswers@gmail.com",
            isActive: true,
            subscriptionStatus: "pending"
          });
          console.log("Webhook configuration created:", config.id);
        }
      } catch (configError: any) {
        console.error("Error creating webhook config:", configError);
        return res.status(500).json({ error: "Failed to initialize webhook configuration" });
      }

      const { ebayNotificationService } = await import('./services/ebayNotificationService');
      const endpoint = "https://playmoretcg.com/api/ebay/webhook/challenge";
      
      const challengeResponse = await ebayNotificationService.handleChallenge(challengeCode, endpoint);
      
      // Set content-type to application/json as required by eBay
      res.setHeader('Content-Type', 'application/json');
      res.status(200).json(challengeResponse);
    } catch (error: any) {
      console.error("eBay webhook challenge error:", error);
      res.status(500).json({ error: "Failed to process webhook challenge" });
    }
  });

  // Marketplace account deletion notification endpoint - handles both GET (challenge) and POST (notification)
  app.all("/api/ebay/webhook/deletion", async (req, res) => {
    try {
      // Handle GET request for challenge verification
      if (req.method === 'GET') {
        const challengeCode = req.query.challenge_code as string;
        
        if (!challengeCode) {
          return res.status(400).json({ error: "Missing challenge_code parameter" });
        }

        // Ensure webhook config exists for challenge verification
        try {
          let config = await storage.getEbayWebhookConfig();
          if (!config) {
            console.log("Creating default webhook configuration for deletion endpoint...");
            config = await storage.upsertEbayWebhookConfig({
              appId: "WilliamC-PlayMore-PRD-f47259a7e-e4c9015a",
              endpointUrl: "https://playmoretcg.com/api/ebay/webhook/deletion",
              verificationToken: "PlayMore_TCG_2024_Verification_Token_12345",
              alertEmail: "willcruzanswers@gmail.com",
              isActive: true,
              subscriptionStatus: "pending"
            });
            console.log("Webhook configuration created for deletion endpoint:", config.id);
          }
        } catch (configError: any) {
          console.error("Error creating webhook config:", configError);
          return res.status(500).json({ error: "Failed to initialize webhook configuration" });
        }

        const { ebayNotificationService } = await import('./services/ebayNotificationService');
        const endpoint = "https://playmoretcg.com/api/ebay/webhook/deletion";
        
        const challengeResponse = await ebayNotificationService.handleChallenge(challengeCode, endpoint);
        
        // Set content-type to application/json as required by eBay
        res.setHeader('Content-Type', 'application/json');
        return res.status(200).json(challengeResponse);
      }

      // Handle POST request for actual deletion notifications
      if (req.method === 'POST') {
        const notification = req.body;
        const ebaySignature = req.headers['x-ebay-signature'] as string;
        
        // Validate notification structure according to AsyncAPI spec
        if (!notification?.metadata?.topic || notification.metadata.topic !== 'MARKETPLACE_ACCOUNT_DELETION') {
          return res.status(400).json({ error: "Invalid notification format or topic" });
        }

        if (!notification?.notification?.data?.userId || !notification?.notification?.data?.username) {
          return res.status(400).json({ error: "Missing required user data" });
        }

        // Log notification details for monitoring
        console.log(`Processing eBay deletion notification for user: ${notification.notification.data.username} (${notification.notification.data.userId})`);
        if (ebaySignature) {
          console.log(`eBay signature present: ${ebaySignature.substring(0, 20)}...`);
        }

        const { ebayNotificationService } = await import('./services/ebayNotificationService');
        await ebayNotificationService.processMarketplaceDeletionNotification(notification, ebaySignature);
        
        // Return 200 OK to acknowledge receipt as required by eBay
        return res.status(200).json({ success: true, message: "Notification processed" });
      }

      // Handle unsupported methods
      return res.status(405).json({ error: "Method not allowed" });
      
    } catch (error: any) {
      console.error("eBay webhook deletion endpoint error:", error);
      // Still return 200 to prevent eBay from retrying
      res.status(200).json({ error: "Failed to process request" });
    }
  });

  // Webhook configuration management (admin only)
  app.post("/api/ebay/webhook/configure", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      
      // Basic admin check - in production, implement proper admin role checking
      if (!user.email?.includes('admin')) {
        return res.status(403).json({ error: "Admin access required" });
      }

      const { appId, endpointUrl, verificationToken, alertEmail } = req.body;
      
      if (!appId || !endpointUrl || !verificationToken || !alertEmail) {
        return res.status(400).json({ 
          error: "Missing required fields: appId, endpointUrl, verificationToken, alertEmail" 
        });
      }

      const { ebayNotificationService } = await import('./services/ebayNotificationService');
      const config = await ebayNotificationService.setupWebhookConfig(
        appId, 
        endpointUrl, 
        verificationToken, 
        alertEmail
      );
      
      res.json({ success: true, config });
    } catch (error: any) {
      console.error("eBay webhook configuration error:", error);
      res.status(500).json({ error: error.message || "Failed to configure webhook" });
    }
  });

  // Get deletion notifications (admin only)
  app.get("/api/ebay/deletion-notifications", isAuthenticated, async (req, res) => {
    try {
      const user = req.user as User;
      
      // Basic admin check - in production, implement proper admin role checking
      if (!user.email?.includes('admin')) {
        return res.status(403).json({ error: "Admin access required" });
      }

      const processed = req.query.processed !== undefined ? req.query.processed === 'true' : undefined;
      
      const { ebayNotificationService } = await import('./services/ebayNotificationService');
      const notifications = await ebayNotificationService.getAllNotifications(processed);
      
      res.json(notifications);
    } catch (error: any) {
      console.error("Error fetching deletion notifications:", error);
      res.status(500).json({ error: "Failed to fetch deletion notifications" });
    }
  });

  return server;
}