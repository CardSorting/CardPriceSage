// Infrastructure Implementation - TCGPlayer Web Scraping Service
// Extracts authentic pricing data from TCGPlayer product pages

import { chromium, Browser, Page } from 'playwright';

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

export class TCGPlayerWebScraper {
  private browser: Browser | null = null;

  async initialize(): Promise<void> {
    try {
      this.browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
    } catch (error) {
      throw new Error(`Playwright browser not available: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async scrapeProductPage(productUrl: string): Promise<ScrapedPriceData> {
    if (!this.browser) {
      await this.initialize();
    }

    const page = await this.browser!.newPage();
    
    try {
      console.log(`Scraping TCGPlayer product page: ${productUrl}`);
      
      // Navigate to the product page
      await page.goto(productUrl, { waitUntil: 'networkidle' });
      
      // Wait for pricing elements to load
      await page.waitForTimeout(3000);

      // Extract market price data
      const marketPrice = await this.extractMarketPrice(page);
      const priceRanges = await this.extractPriceRanges(page);
      const listings = await this.extractListings(page);

      console.log(`Extracted pricing data - Market: $${marketPrice}, Listings: ${listings.length}`);

      return {
        marketPrice,
        lowPrice: priceRanges.low,
        midPrice: priceRanges.mid,
        highPrice: priceRanges.high,
        listings,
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
    } finally {
      await page.close();
    }
  }

  private async extractMarketPrice(page: Page): Promise<number | null> {
    try {
      // Common selectors for TCGPlayer market price
      const selectors = [
        '[data-testid="market-price"] .price',
        '.market-price .price-point',
        '.price-display .market-price',
        '[class*="market"] [class*="price"]',
        '.price-wrapper .market-price'
      ];

      for (const selector of selectors) {
        const element = await page.$(selector);
        if (element) {
          const text = await element.textContent();
          const price = this.parsePrice(text);
          if (price) return price;
        }
      }

      // Fallback: look for any element containing "Market Price"
      const marketElement = await page.$('text=/Market Price/i');
      if (marketElement) {
        const parent = await marketElement.$('..');
        if (parent) {
          const text = await parent.textContent();
          return this.parsePrice(text);
        }
      }

      return null;
    } catch (error) {
      console.error('Error extracting market price:', error);
      return null;
    }
  }

  private async extractPriceRanges(page: Page): Promise<{ low: number | null; mid: number | null; high: number | null }> {
    try {
      const ranges: { low: number | null; mid: number | null; high: number | null } = { low: null, mid: null, high: null };

      // Look for price range elements
      const priceElements = await page.$$('[class*="price"], .price-point, [data-testid*="price"]');
      
      for (const element of priceElements) {
        const text = await element.textContent();
        const price = this.parsePrice(text);
        
        if (price) {
          const parentText = await element.evaluate(el => el.parentElement?.textContent?.toLowerCase() || '');
          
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

  private async extractListings(page: Page): Promise<Array<{ price: number; condition: string; quantity: number; seller: string }>> {
    try {
      const listings = [];

      // Look for listing rows or cards
      const listingSelectors = [
        '.listing-item',
        '.product-listing',
        '[data-testid="listing"]',
        '.seller-listing',
        'tr[class*="listing"]'
      ];

      for (const selector of listingSelectors) {
        const elements = await page.$$(selector);
        
        for (const element of elements) {
          const listing = await this.extractSingleListing(element);
          if (listing) {
            listings.push(listing);
          }
        }

        if (listings.length > 0) break; // Found listings with this selector
      }

      return listings.slice(0, 10); // Return top 10 listings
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
      const seller = this.extractSeller(text) || 'Unknown Seller';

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
    const conditions = ['Near Mint', 'NM', 'Lightly Played', 'LP', 'Moderately Played', 'MP', 'Heavily Played', 'HP', 'Damaged', 'DM'];
    
    for (const condition of conditions) {
      if (text.toLowerCase().includes(condition.toLowerCase())) {
        return condition;
      }
    }
    
    return null;
  }

  private extractQuantity(text: string): number | null {
    const qtyMatch = text.match(/(?:qty|quantity)[\s:]*(\d+)/i);
    return qtyMatch ? parseInt(qtyMatch[1]) : null;
  }

  private extractSeller(text: string): string | null {
    // Look for seller names or store names
    const sellerMatch = text.match(/(?:seller|from|by)[\s:]*([a-zA-Z0-9_]+)/i);
    return sellerMatch ? sellerMatch[1] : null;
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}