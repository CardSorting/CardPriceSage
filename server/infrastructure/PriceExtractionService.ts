// Infrastructure Implementation - Price Extraction Service
// Following Single Responsibility and Open/Closed Principles

import { IPriceExtractionService, PriceMatch, ExtractionContext } from '../domain/services/IPriceExtractionService';
import { SearchResult } from '../domain/services/IPriceSearchService';

export class PriceExtractionService implements IPriceExtractionService {
  
  async extractPrices(searchResults: SearchResult[], card: any): Promise<any[]> {
    console.log(`=== PRICE EXTRACTION ACTIVATED ===`);
    console.log(`Processing ${searchResults.length} search results for ${card.name}`);
    
    const allPrices = [];
    
    for (const result of searchResults) {
      const context = {
        cardName: card.name,
        setName: card.set,
        cardNumber: card.number,
        targetCondition: card.condition || 'Near Mint'
      };
      
      const extractedPrices = this.extractPricesFromResult(result, context);
      allPrices.push(...extractedPrices);
    }
    
    console.log(`Extracted ${allPrices.length} total price matches`);
    return allPrices;
  }
  private readonly pricePatterns = [
    // High priority - specific pricing contexts
    { pattern: /available\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /starting\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /price[:\s]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /selling\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /listed\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /buy\s+for\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    
    // Medium priority - contextual pricing
    { pattern: /market\s+value[:\s]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    { pattern: /worth\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    { pattern: /valued\s+at\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    { pattern: /from\s+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    
    // Condition-specific pricing
    { pattern: /near\s+mint[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    { pattern: /nm[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    { pattern: /lightly\s+played[:\s-]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    
    // TCGPlayer specific patterns
    { pattern: /\$(\d+(?:\.\d{1,2})?)\s+on\s+TCGplayer/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /TCGplayer.*?\$(\d+(?:\.\d{1,2})?)/gi, priority: 'medium' as const, type: 'contextual' as const },
    
    // Generic dollar amount patterns (lower priority)
    { pattern: /\$(\d+(?:\.\d{1,2})?)/gi, priority: 'low' as const, type: 'general' as const },
    { pattern: /tcgplayer[:\s]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    { pattern: /tcg\s+player[:\s]+\$(\d+(?:\.\d{1,2})?)/gi, priority: 'high' as const, type: 'specific' as const },
    
    // General dollar patterns (lowest priority)
    { pattern: /\$(\d+(?:\.\d{1,2})?)/g, priority: 'low' as const, type: 'general' as const }
  ];

  private readonly conditionPatterns = [
    { pattern: /near\s+mint|nm(?!\w)/gi, condition: 'Near Mint' },
    { pattern: /lightly\s+played|lp(?!\w)/gi, condition: 'Lightly Played' },
    { pattern: /moderately\s+played|mp(?!\w)/gi, condition: 'Moderately Played' },
    { pattern: /heavily\s+played|hp(?!\w)/gi, condition: 'Heavily Played' },
    { pattern: /damaged|dmg/gi, condition: 'Damaged' },
    { pattern: /mint(?!\w)/gi, condition: 'Mint' }
  ];

  extractPricesFromResult(searchResult: SearchResult, context: ExtractionContext): PriceMatch[] {
    const fullText = this.combineResultText(searchResult);
    const extractedPrices: PriceMatch[] = [];

    console.log(`Analyzing result: ${searchResult.title}`);
    console.log(`URL: ${searchResult.url}`);
    console.log(`Text sample: ${fullText.substring(0, 200)}...`);

    // Apply price patterns with priority ordering
    for (const { pattern, priority, type } of this.pricePatterns) {
      let match;
      pattern.lastIndex = 0; // Reset regex state
      
      while ((match = pattern.exec(fullText)) !== null) {
        const priceValue = parseFloat(match[1]);
        
        if (this.isValidPrice(priceValue)) {
          const priceMatch: PriceMatch = {
            value: priceValue,
            context: match[0],
            confidence: this.calculatePriceConfidence(match[0], priority, searchResult.url),
            patternType: type,
            priority: priority,
            sourceText: this.extractContextText(fullText, match.index, 50)
          };
          
          extractedPrices.push(priceMatch);
        }
      }
    }

    // Sort by priority and confidence
    const sortedPrices = this.prioritizePrices(extractedPrices);
    console.log(`Found ${sortedPrices.length} potential prices: ${sortedPrices.map(p => `$${p.value} (${p.patternType})`).join(', ')}`);
    
    return sortedPrices.slice(0, 3); // Return top 3 most reliable prices
  }

  calculateRelevanceScore(searchResult: SearchResult, context: ExtractionContext): number {
    const text = this.combineResultText(searchResult).toLowerCase();
    const cardName = context.cardName.toLowerCase();
    const setName = context.setName?.toLowerCase();
    const cardNumber = context.cardNumber;
    const url = searchResult.url.toLowerCase();

    let score = 0;

    // Exact card name match (highest weight)
    if (cardName && text.includes(cardName)) score += 25;
    
    // Exact set match
    if (setName && setName !== 'unknown' && text.includes(setName)) score += 20;
    
    // Card number match (very important for uniqueness)
    if (cardNumber && text.includes(cardNumber)) score += 15;
    
    // Rarity match
    if (context.game && text.includes(context.game.toLowerCase())) score += 10;
    
    // Platform bonuses
    if (url.includes('tcgplayer.com')) score += 15;
    if (url.includes('/product/')) score += 10;
    if (url.includes('ebay.com')) score += 8;
    
    // Content relevance
    if (text.includes('market price') || text.includes('pricing')) score += 8;
    if (text.includes('condition')) score += 5;
    
    // Condition match
    if (context.condition && text.includes(context.condition.toLowerCase())) score += 5;

    return Math.min(score, 100);
  }

  extractCondition(text: string): string | null {
    const lowerText = text.toLowerCase();
    
    for (const { pattern, condition } of this.conditionPatterns) {
      pattern.lastIndex = 0;
      if (pattern.test(lowerText)) {
        return condition;
      }
    }
    
    return null;
  }

  private combineResultText(result: SearchResult): string {
    return [
      result.title || '',
      result.description || '',
      result.snippet || ''
    ].join(' ');
  }

  private isValidPrice(price: number): boolean {
    return price > 0.01 && price < 2000 && !isNaN(price);
  }

  private calculatePriceConfidence(context: string, priority: string, url: string): number {
    let confidence = 40; // Base confidence
    
    // Priority-based confidence boost
    if (priority === 'high') confidence += 30;
    else if (priority === 'medium') confidence += 20;
    else confidence += 10;
    
    // Platform-based confidence boost
    if (url.includes('tcgplayer.com')) confidence += 20;
    else if (url.includes('ebay.com')) confidence += 15;
    else if (url.includes('cardmarket.com')) confidence += 15;
    
    // Context-based confidence
    if (context.toLowerCase().includes('available')) confidence += 10;
    if (context.toLowerCase().includes('starting at')) confidence += 8;
    if (context.toLowerCase().includes('market')) confidence += 8;
    
    return Math.min(confidence, 95);
  }

  private extractContextText(fullText: string, position: number, radius: number): string {
    const start = Math.max(0, position - radius);
    const end = Math.min(fullText.length, position + radius);
    return fullText.substring(start, end);
  }

  private prioritizePrices(prices: PriceMatch[]): PriceMatch[] {
    const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    
    return prices.sort((a, b) => {
      // First sort by priority
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) return priorityDiff;
      
      // Then by confidence
      return b.confidence - a.confidence;
    });
  }
}