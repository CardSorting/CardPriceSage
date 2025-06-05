// Browserbase Cloud Browser Web Scraper
// Provides authentic pricing data extraction using cloud browsers

import { Browserbase } from "@browserbasehq/sdk";
import { chromium } from "playwright-core";

export interface ScrapedPriceData {
  marketPrice: number | null;
  lowPrice: number | null;
  midPrice: number | null;
  highPrice: number | null;
  listings: Array<{
    price: number;
    condition: string;
    quantity: number;
    seller: string;
  }>;
  productUrl: string;
}

export class BrowserbaseWebScraper {
  private browserbase: Browserbase;

  constructor() {
    this.browserbase = new Browserbase({
      apiKey: process.env.BROWSERBASE_API_KEY!
    });
  }

  async scrapeProductPage(productUrl: string): Promise<ScrapedPriceData> {
    try {
      // Create cloud browser session
      const session = await this.browserbase.sessions.create({
        projectId: process.env.BROWSERBASE_PROJECT_ID!
      });

      // Connect to cloud browser using proper CDP connection
      const browser = await chromium.connectOverCDP(session.connectUrl);
      
      // Use default context and page for stealth features
      const context = browser.contexts()[0];
      const page = context.pages()[0];

      // Navigate to product page with faster loading
      await page.goto(productUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
      
      // Wait for pricing elements to load with targeted selector
      try {
        await page.waitForSelector('.spotlight__price, [data-testid="market-price"], .price-point__data', { timeout: 8000 });
      } catch (e) {
        // Continue if specific selectors not found, but add small delay for dynamic content
        await page.waitForTimeout(3000);
      }
      
      // Extract pricing data with targeted approach
      const marketPrice = await this.extractMarketPrice(page);
      const listings = await this.extractListings(page);
      
      // Calculate ranges from listings for speed
      const prices = listings.map(l => l.price).filter(p => p > 0);
      const priceRanges = {
        low: prices.length > 0 ? Math.min(...prices) : null,
        mid: marketPrice,
        high: prices.length > 0 ? Math.max(...prices) : null
      };

      await browser.close();

      return {
        marketPrice,
        lowPrice: priceRanges.low,
        midPrice: priceRanges.mid,
        highPrice: priceRanges.high,
        listings: listings.slice(0, 10), // Limit for performance
        productUrl
      };
    } catch (error) {
      console.error(`Failed to scrape ${productUrl}:`, error);
      return {
        marketPrice: null,
        lowPrice: null,
        midPrice: null,
        highPrice: null,
        listings: [],
        productUrl
      };
    }
  }

  private async extractMarketPrice(page: any): Promise<number | null> {
    try {
      // Use page.evaluate for faster price extraction targeting specific elements
      const marketPrice = await page.evaluate(() => {
        // Target the specific spotlight price element you mentioned
        const spotlightPrice = document.querySelector('.spotlight__price');
        if (spotlightPrice && spotlightPrice.textContent) {
          const match = spotlightPrice.textContent.match(/\$?([\d,]+\.?\d*)/);
          if (match) {
            return parseFloat(match[1].replace(/,/g, ''));
          }
        }

        // Fallback selectors for TCGPlayer
        const selectors = [
          '[data-testid="market-price"] .price',
          '.market-price .price-point__data',
          '.price-point--market .price-point__data',
          '[class*="market"] [class*="price"]'
        ];

        for (const selector of selectors) {
          const element = document.querySelector(selector);
          if (element && element.textContent) {
            const match = element.textContent.match(/\$?([\d,]+\.?\d*)/);
            if (match) {
              return parseFloat(match[1].replace(/,/g, ''));
            }
          }
        }

        return null;
      });

      return marketPrice;
    } catch (error) {
      console.error('Error extracting market price:', error);
      return null;
    }
  }

  private async extractPriceRanges(page: any): Promise<{ low: number | null; mid: number | null; high: number | null }> {
    try {
      const ranges: { low: number | null; mid: number | null; high: number | null } = { low: null, mid: null, high: null };

      // Look for price range elements
      const priceElements = await page.$$('[class*="price"], .price-point, [data-testid*="price"]');
      
      for (const element of priceElements) {
        const text = await element.textContent();
        const price = this.parsePrice(text);
        
        if (price) {
          const parentText = await element.evaluate((el: any) => el.parentElement?.textContent?.toLowerCase() || '');
          
          if (parentText.includes('low') || parentText.includes('min')) {
            ranges.low = price;
          } else if (parentText.includes('mid') || parentText.includes('median')) {
            ranges.mid = price;
          } else if (parentText.includes('high') || parentText.includes('max')) {
            ranges.high = price;
          }
        }
      }

      return ranges;
    } catch (error) {
      console.error('Error extracting price ranges:', error);
      return { low: null, mid: null, high: null };
    }
  }

  private async extractListings(page: any): Promise<Array<{ price: number; condition: string; quantity: number; seller: string }>> {
    try {
      // Use page.evaluate for faster listing extraction
      const listings = await page.evaluate(() => {
        const results: Array<{ price: number; condition: string; quantity: number; seller: string }> = [];
        
        // Target TCGPlayer listing containers
        const selectors = [
          '[data-testid*="listing"]',
          '.listing-item',
          '.product-listing',
          '.marketplace-listing',
          '[class*="listing"]'
        ];
        
        for (const selector of selectors) {
          const elements = document.querySelectorAll(selector);
          
          for (let i = 0; i < elements.length; i++) {
            const element = elements[i];
            const text = element.textContent || '';
            
            // Extract price
            const priceMatch = text.match(/\$?([\d,]+\.?\d*)/);
            if (priceMatch) {
              const price = parseFloat(priceMatch[1].replace(/,/g, ''));
              
              // Extract condition
              const conditionMatch = text.match(/\b(Near Mint|Lightly Played|Moderately Played|Heavily Played|Damaged|NM|LP|MP|HP|DMG)\b/i);
              const condition = conditionMatch ? conditionMatch[1] : 'Near Mint';
              
              // Extract seller
              const sellerElement = element.querySelector('[class*="seller"], [class*="vendor"], [data-testid*="seller"]');
              const seller = sellerElement?.textContent?.trim() || 'TCGPlayer';
              
              if (price > 0) {
                results.push({
                  price,
                  condition,
                  quantity: 1,
                  seller
                });
              }
            }
          }
          
          if (results.length > 0) break;
        }
        
        return results.slice(0, 10);
      });

      return listings;
    } catch (error) {
      console.error('Error extracting listings:', error);
      return [];
    }
  }

  private async extractSingleListing(element: any): Promise<{ price: number; condition: string; quantity: number; seller: string } | null> {
    try {
      const text = await element.textContent();
      const price = this.parsePrice(text);
      
      if (!price) return null;

      const condition = this.extractCondition(text) || 'Unknown';
      const quantity = this.extractQuantity(text) || 1;
      const seller = this.extractSeller(text) || 'Unknown';

      return { price, condition, quantity, seller };
    } catch (error) {
      return null;
    }
  }

  private parsePrice(text: string | null): number | null {
    if (!text) return null;
    
    const priceMatch = text.match(/\$(\d+(?:\.\d{1,2})?)/);
    return priceMatch ? parseFloat(priceMatch[1]) : null;
  }

  private extractCondition(text: string): string | null {
    const conditions = ['Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged'];
    const lowerText = text.toLowerCase();
    
    for (const condition of conditions) {
      if (lowerText.includes(condition.toLowerCase())) {
        return condition;
      }
    }
    
    return null;
  }

  private extractQuantity(text: string): number | null {
    const quantityMatch = text.match(/qty:?\s*(\d+)/i) || text.match(/(\d+)\s*available/i);
    return quantityMatch ? parseInt(quantityMatch[1]) : null;
  }

  private extractSeller(text: string): string | null {
    // Extract seller name from listing text
    const sellerMatch = text.match(/sold by:?\s*([^$\n]+)/i);
    return sellerMatch ? sellerMatch[1].trim() : null;
  }
}