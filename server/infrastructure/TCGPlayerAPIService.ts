// TCGPlayer Direct API Integration for Authentic Pricing Data
// Following clean architecture principles for external service integration

interface TCGPlayerConfig {
  publicKey: string;
  privateKey: string;
  baseUrl: string;
}

interface TCGPlayerProduct {
  productId: number;
  name: string;
  cleanName: string;
  imageUrl: string;
  categoryId: number;
  groupId: number;
  url: string;
  modifiedOn: string;
}

interface TCGPlayerPrice {
  productId: number;
  lowPrice: number;
  midPrice: number;
  highPrice: number;
  marketPrice: number;
  directLowPrice: number;
  subTypeName: string;
}

export class TCGPlayerAPIService {
  private readonly config: TCGPlayerConfig;
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  constructor(publicKey: string, privateKey: string) {
    this.config = {
      publicKey,
      privateKey,
      baseUrl: 'https://api.tcgplayer.com'
    };
  }

  async searchProducts(cardName: string, setName?: string): Promise<TCGPlayerProduct[]> {
    await this.ensureValidToken();
    
    const searchParams = new URLSearchParams({
      categoryId: '1', // Magic: The Gathering
      productName: cardName,
      limit: '10'
    });

    if (setName) {
      searchParams.append('groupName', setName);
    }

    const response = await fetch(`${this.config.baseUrl}/catalog/products?${searchParams}`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`TCGPlayer API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.results || [];
  }

  async getProductPricing(productId: number): Promise<TCGPlayerPrice | null> {
    await this.ensureValidToken();
    
    const response = await fetch(`${this.config.baseUrl}/pricing/product/${productId}`, {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      console.error(`Failed to get pricing for product ${productId}: ${response.statusText}`);
      return null;
    }

    const data = await response.json();
    return data.results?.[0] || null;
  }

  async getCardPricing(cardName: string, setName?: string): Promise<{
    productId: number;
    name: string;
    pricing: TCGPlayerPrice;
  } | null> {
    try {
      const products = await this.searchProducts(cardName, setName);
      
      if (products.length === 0) {
        console.log(`No products found for ${cardName} in ${setName}`);
        return null;
      }

      // Find best matching product
      const bestMatch = this.findBestMatch(products, cardName);
      const pricing = await this.getProductPricing(bestMatch.productId);

      if (!pricing) {
        return null;
      }

      return {
        productId: bestMatch.productId,
        name: bestMatch.name,
        pricing
      };
    } catch (error) {
      console.error('Error getting card pricing:', error);
      return null;
    }
  }

  private findBestMatch(products: TCGPlayerProduct[], cardName: string): TCGPlayerProduct {
    const cleanSearchName = cardName.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    
    return products.reduce((best, current) => {
      const currentScore = this.calculateMatchScore(current.cleanName, cleanSearchName);
      const bestScore = this.calculateMatchScore(best.cleanName, cleanSearchName);
      
      return currentScore > bestScore ? current : best;
    });
  }

  private calculateMatchScore(productName: string, searchName: string): number {
    const productClean = productName.toLowerCase();
    const searchClean = searchName.toLowerCase();
    
    if (productClean === searchClean) return 100;
    if (productClean.includes(searchClean)) return 80;
    
    // Word-based matching
    const productWords = productClean.split(/\s+/);
    const searchWords = searchClean.split(/\s+/);
    const matchingWords = searchWords.filter(word => 
      productWords.some(pWord => pWord.includes(word) || word.includes(pWord))
    );
    
    return (matchingWords.length / searchWords.length) * 60;
  }

  private async ensureValidToken(): Promise<void> {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return;
    }

    await this.refreshAccessToken();
  }

  private async refreshAccessToken(): Promise<void> {
    const response = await fetch(`${this.config.baseUrl}/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: this.config.publicKey,
        client_secret: this.config.privateKey
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to get TCGPlayer access token: ${response.statusText}`);
    }

    const tokenData = await response.json();
    this.accessToken = tokenData.access_token;
    this.tokenExpiry = Date.now() + (tokenData.expires_in * 1000) - 60000; // 1 minute buffer
  }
}