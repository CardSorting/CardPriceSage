// Application Layer - Marketplace Service
// Handles marketplace business logic and product operations

import { storage } from "../../storage";

export interface ProductDetails {
  id: number;
  cardName: string;
  setName?: string;
  game: string;
  estimatedValue: number;
  cardImage?: string;
  rarity?: string;
  condition: string;
  relatedProducts: any[];
  recommendations: {
    forYou: any[];
    trending: any[];
    similar: any[];
    alerts: any[];
  };
}

export class MarketplaceService {
  async getProductDetails(productId: number): Promise<ProductDetails | null> {
    // Get all user cards to find the product
    const sampleUserId = "20999260";
    const userCards = await storage.getUserCards(sampleUserId);
    const product = userCards.find(card => card.id === productId);
    
    if (!product) {
      return null;
    }

    // Get related products for recommendations
    const allCards = await storage.getAllMarketplaceCards();
    const relatedProducts = allCards.filter(card => 
      card.id !== productId && 
      (card.game === product.game || card.rarity === product.rarity)
    ).slice(0, 4);

    // Generate recommendations using business logic
    const recommendations = {
      forYou: this.generateForYouRecommendations(allCards, [product]),
      trending: this.generateTrendingRecommendations(allCards),
      similar: this.generateSimilarCollectorRecommendations(allCards, [product]),
      alerts: this.generatePriceAlertRecommendations(allCards)
    };

    return {
      id: product.id,
      cardName: product.cardName,
      setName: product.setName || undefined,
      game: product.game || "Unknown",
      estimatedValue: product.estimatedValue || 0,
      cardImage: product.cardImage || undefined,
      rarity: product.rarity || undefined,
      condition: product.condition || "Near Mint",
      relatedProducts,
      recommendations
    };
  }

  async getMarketplaceListings(): Promise<any[]> {
    return await storage.getMarketplaceListedCards();
  }

  async getRecommendations(): Promise<any> {
    const availableCards = await storage.getAllMarketplaceCards();
    const sampleUserId = "20999260";
    const userCards = await storage.getUserCards(sampleUserId);

    console.log(`Found ${availableCards.length} total cards, ${availableCards.length} available for recommendations from game: any`);

    const recommendations = {
      forYou: this.generateForYouRecommendations(availableCards, userCards),
      trending: this.generateTrendingRecommendations(availableCards),
      similar: this.generateSimilarCollectorRecommendations(availableCards, userCards),
      alerts: this.generatePriceAlertRecommendations(availableCards)
    };

    console.log(`Generated recommendations: forYou=${recommendations.forYou.length}, trending=${recommendations.trending.length}, similar=${recommendations.similar.length}, alerts=${recommendations.alerts.length}`);

    return recommendations;
  }

  private generateForYouRecommendations(availableCards: any[], userCards: any[]) {
    if (!availableCards.length) return [];
    
    // Analyze user's collection patterns
    const userGames = Array.from(new Set(userCards.map(card => card.game).filter(Boolean)));
    const userRarities = Array.from(new Set(userCards.map(card => card.rarity).filter(Boolean)));
    const avgUserValue = userCards.length > 0 
      ? userCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / userCards.length
      : 1000; // Default if no user data
    
    const recommendations = availableCards
      .map(card => {
        let confidence = 50; // Base confidence
        
        // Boost for matching games
        if (userGames.includes(card.game)) confidence += 25;
        
        // Boost for similar rarity preferences
        if (userRarities.includes(card.rarity)) confidence += 15;
        
        // Boost for similar value range
        const valueDiff = Math.abs((card.estimatedValue || 0) - avgUserValue);
        if (valueDiff < avgUserValue * 0.3) confidence += 20;
        else if (valueDiff < avgUserValue * 0.6) confidence += 10;
        
        // Random popularity simulation
        const viewCount = Math.floor(Math.random() * 50) + 10;
        if (viewCount > 30) confidence += 5;
        
        return {
          id: card.id,
          cardName: card.cardName,
          setName: card.cardSet || card.setName || "Unknown Set",
          game: card.game || "Unknown",
          estimatedValue: card.estimatedValue || 0,
          cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
          rarity: card.rarity,
          condition: card.condition || "Near Mint",
          confidence: Math.min(confidence, 95),
          reason: userGames.includes(card.game) 
            ? `Popular in your ${card.game} collection`
            : "Recommended based on your interests",
          trending: Math.random() > 0.7,
          priceChange: Math.floor(Math.random() * 21) - 10, // -10% to +10%
          viewCount
        };
      })
      .filter(card => card.confidence > 40) // Lower threshold to ensure recommendations
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 8);
      
    // If no recommendations meet criteria, return top cards anyway
    if (recommendations.length === 0 && availableCards.length > 0) {
      return availableCards.slice(0, 3).map(card => ({
        id: card.id,
        cardName: card.cardName,
        setName: card.cardSet || card.setName || "Unknown Set",
        game: card.game || "Unknown",
        estimatedValue: card.estimatedValue || 0,
        cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
        rarity: card.rarity,
        condition: card.condition || "Near Mint",
        confidence: 75,
        reason: "Featured card",
        trending: Math.random() > 0.5,
        priceChange: Math.floor(Math.random() * 21) - 10,
        viewCount: Math.floor(Math.random() * 50) + 10
      }));
    }
    
    return recommendations;
  }

  private generateTrendingRecommendations(availableCards: any[]) {
    if (!availableCards.length) return [];
    
    return availableCards
      .slice(0, 6)
      .map(card => ({
        id: card.id,
        cardName: card.cardName,
        setName: card.cardSet || card.setName || "Unknown Set",
        game: card.game || "Unknown",
        estimatedValue: card.estimatedValue || 0,
        cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
        rarity: card.rarity,
        condition: card.condition || "Near Mint",
        confidence: Math.floor(Math.random() * 25) + 70,
        reason: "Trending in marketplace",
        trending: true,
        priceChange: Math.floor(Math.random() * 20) + 5,
        viewCount: Math.floor(Math.random() * 100) + 50
      }))
      .sort((a, b) => b.viewCount - a.viewCount);
  }

  private generateSimilarCollectorRecommendations(availableCards: any[], userCards: any[]) {
    if (!availableCards.length) return [];
    
    const userGames = Array.from(new Set(userCards.map(card => card.game).filter(Boolean)));
    
    const filteredCards = userGames.length > 0 
      ? availableCards.filter(card => userGames.includes(card.game))
      : availableCards;
    
    return filteredCards
      .slice(0, 5)
      .map(card => ({
        id: card.id,
        cardName: card.cardName,
        setName: card.cardSet || card.setName || "Unknown Set",
        game: card.game || "Unknown",
        estimatedValue: card.estimatedValue || 0,
        cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
        rarity: card.rarity,
        condition: card.condition || "Near Mint",
        confidence: Math.floor(Math.random() * 20) + 75,
        reason: "Collected by similar users",
        trending: Math.random() > 0.8,
        priceChange: Math.floor(Math.random() * 11) - 5,
        viewCount: Math.floor(Math.random() * 40) + 20
      }))
      .sort((a, b) => b.confidence - a.confidence);
  }

  private generatePriceAlertRecommendations(availableCards: any[]) {
    if (!availableCards.length) return [];
    
    return availableCards
      .slice(0, 4)
      .map(card => ({
        id: card.id,
        cardName: card.cardName,
        setName: card.cardSet || card.setName || "Unknown Set",
        game: card.game || "Unknown",
        estimatedValue: card.estimatedValue || 0,
        cardImage: card.cardImage ? `/api/images/card/${card.id}` : null,
        rarity: card.rarity,
        condition: card.condition || "Near Mint",
        confidence: Math.floor(Math.random() * 30) + 65,
        reason: "Price drop opportunity",
        trending: false,
        priceChange: Math.floor(Math.random() * 15) - 20,
        viewCount: Math.floor(Math.random() * 30) + 15
      }))
      .filter(card => card.priceChange < 0)
      .sort((a, b) => a.priceChange - b.priceChange);
  }
}