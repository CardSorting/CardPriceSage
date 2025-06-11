import crypto from 'crypto';
import { User, UserCard, InsertEbaySyncLog } from '../../shared/schema';

// eBay API Configuration
interface EbayConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  ruName: string; // RuName for eBay OAuth
  environment: 'sandbox' | 'production';
}

// eBay OAuth Token Response
interface EbayTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  refresh_token_expires_in: number;
}

// eBay Item Response
interface EbayItemResponse {
  ItemID: string;
  StartTime: string;
  EndTime: string;
  TimeLeft: string;
  ListingStatus: string;
  CurrentPrice?: {
    _: string;
    currencyID: string;
  };
  Quantity: number;
  QuantitySold: number;
}

// eBay Category Structure
interface EbayCategory {
  CategoryID: string;
  CategoryName: string;
  CategoryParentID?: string;
  CategoryLevel: number;
  LeafCategory: boolean;
}

export class EbayService {
  private config: EbayConfig;
  private baseUrl: string;
  private apiUrl: string;

  constructor() {
    this.config = {
      clientId: process.env.EBAY_CLIENT_ID || '',
      clientSecret: process.env.EBAY_CLIENT_SECRET || '',
      redirectUri: process.env.EBAY_REDIRECT_URI || '',
      ruName: process.env.EBAY_RU_NAME || '',
      environment: (process.env.EBAY_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox'
    };

    this.baseUrl = this.config.environment === 'production' 
      ? 'https://api.ebay.com'
      : 'https://api.sandbox.ebay.com';
      
    this.apiUrl = this.config.environment === 'production'
      ? 'https://svcs.ebay.com/services/search/FindingService/v1'
      : 'https://svcs.sandbox.ebay.com/services/search/FindingService/v1';
  }

  // Generate OAuth URL for user authorization
  generateAuthUrl(userId: string): string {
    const state = this.generateSecureState(userId);
    const scopes = [
      'https://api.ebay.com/oauth/api_scope',
      'https://api.ebay.com/oauth/api_scope/sell.inventory.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.inventory',
      'https://api.ebay.com/oauth/api_scope/sell.account.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.account',
      'https://api.ebay.com/oauth/api_scope/sell.fulfillment.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.fulfillment',
      'https://api.ebay.com/oauth/api_scope/sell.item',
      'https://api.ebay.com/oauth/api_scope/sell.item.draft',
      'https://api.ebay.com/oauth/api_scope/sell.stores',
      'https://api.ebay.com/oauth/api_scope/sell.stores.readonly',
      'https://api.ebay.com/oauth/api_scope/commerce.identity.readonly'
    ].join(' ');

    const authUrl = this.config.environment === 'production'
      ? 'https://auth.ebay.com/oauth2/authorize'
      : 'https://auth.sandbox.ebay.com/oauth2/authorize';

    const params = new URLSearchParams({
      client_id: this.config.clientId,
      response_type: 'code',
      redirect_uri: this.config.redirectUri,
      scope: scopes,
      state: state
    });

    return `${authUrl}?${params.toString()}`;
  }

  // Exchange authorization code for access token
  async exchangeCodeForToken(code: string): Promise<EbayTokenResponse> {
    const tokenUrl = this.config.environment === 'production'
      ? 'https://api.ebay.com/identity/v1/oauth2/token'
      : 'https://api.sandbox.ebay.com/identity/v1/oauth2/token';

    const credentials = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: this.config.redirectUri
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay token exchange failed: ${error}`);
    }

    return await response.json();
  }

  // Refresh access token using refresh token
  async refreshToken(refreshToken: string): Promise<EbayTokenResponse> {
    const tokenUrl = this.config.environment === 'production'
      ? 'https://api.ebay.com/identity/v1/oauth2/token'
      : 'https://api.sandbox.ebay.com/identity/v1/oauth2/token';

    const credentials = Buffer.from(`${this.config.clientId}:${this.config.clientSecret}`).toString('base64');

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay token refresh failed: ${error}`);
    }

    return await response.json();
  }

  // Create a new listing on eBay
  async createListing(card: UserCard, user: User, accessToken: string): Promise<string> {
    const listingData = this.buildListingData(card, user);
    
    const response = await fetch(`${this.baseUrl}/sell/inventory/v1/inventory_item`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      },
      body: JSON.stringify(listingData)
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay listing creation failed: ${error}`);
    }

    const result = await response.json();
    return result.sku; // eBay returns SKU as identifier
  }

  // Update existing listing on eBay
  async updateListing(card: UserCard, user: User, accessToken: string): Promise<void> {
    if (!card.ebayListingId) {
      throw new Error('Card does not have an eBay listing ID');
    }

    const listingData = this.buildListingData(card, user);
    
    const response = await fetch(`${this.baseUrl}/sell/inventory/v1/inventory_item/${card.ebayListingId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      },
      body: JSON.stringify(listingData)
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay listing update failed: ${error}`);
    }
  }

  // Delete listing from eBay
  async deleteListing(listingId: string, accessToken: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/sell/inventory/v1/inventory_item/${listingId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay listing deletion failed: ${error}`);
    }
  }

  // Get listing status from eBay
  async getListingStatus(listingId: string, accessToken: string): Promise<EbayItemResponse> {
    const response = await fetch(`${this.baseUrl}/sell/inventory/v1/inventory_item/${listingId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay listing status check failed: ${error}`);
    }

    return await response.json();
  }

  // Get eBay categories for trading cards
  async getCategories(accessToken: string): Promise<EbayCategory[]> {
    const response = await fetch(`${this.baseUrl}/commerce/taxonomy/v1/category_tree/0`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay categories fetch failed: ${error}`);
    }

    const result = await response.json();
    return this.filterTradingCardCategories(result.categoryTree);
  }

  // Build listing data structure for eBay API
  private buildListingData(card: UserCard, user: User) {
    const condition = this.mapConditionToEbay(card.condition || 'Near Mint');
    const category = this.getCategoryForGame(card.game || '');
    
    return {
      sku: `${user.id}-${card.id}-${Date.now()}`,
      product: {
        title: `${card.cardName} - ${card.setName} ${card.condition ? `(${card.condition})` : ''}`,
        description: this.buildDescription(card),
        imageUrls: card.cardImage ? [this.convertBase64ToImageUrl(card.cardImage)] : [],
        aspects: {
          Brand: [card.game || 'Trading Card Game'],
          Type: ['Trading Card'],
          Set: [card.setName || 'Unknown'],
          Condition: [condition],
          ...(card.rarity && { Rarity: [card.rarity] }),
          ...(card.cardNumber && { 'Card Number': [card.cardNumber] })
        }
      },
      condition: condition,
      packageWeightAndSize: {
        dimensions: {
          height: 3.5,
          length: 2.5,
          width: 0.1,
          unit: 'INCH'
        },
        weight: {
          value: 0.1,
          unit: 'OUNCE'
        }
      },
      availability: {
        shipToLocationAvailability: {
          quantity: card.quantity || 1
        }
      }
    };
  }

  // Map internal condition to eBay condition
  private mapConditionToEbay(condition: string): string {
    const conditionMap: { [key: string]: string } = {
      'Mint': 'Brand New',
      'Near Mint': 'Like New',
      'Lightly Played': 'Very Good',
      'Moderately Played': 'Good',
      'Heavily Played': 'Acceptable',
      'Damaged': 'For parts or not working'
    };
    
    return conditionMap[condition] || 'Like New';
  }

  // Get appropriate eBay category for card game
  private getCategoryForGame(game: string): string {
    const categoryMap: { [key: string]: string } = {
      'Pokemon': '183454', // Pokemon Trading Card Game
      'Magic: The Gathering': '31395', // Magic the Gathering
      'Yu-Gi-Oh!': '31395', // Yu-Gi-Oh Trading Card Game
      'Baseball': '213', // Baseball Cards
      'Football': '215', // Football Cards
      'Basketball': '214' // Basketball Cards
    };
    
    return categoryMap[game] || '183454'; // Default to Pokemon category
  }

  // Build comprehensive listing description
  private buildDescription(card: UserCard): string {
    let description = `<h2>${card.cardName}</h2>`;
    
    if (card.setName) {
      description += `<p><strong>Set:</strong> ${card.setName}</p>`;
    }
    
    if (card.condition) {
      description += `<p><strong>Condition:</strong> ${card.condition}</p>`;
    }
    
    if (card.rarity) {
      description += `<p><strong>Rarity:</strong> ${card.rarity}</p>`;
    }
    
    if (card.cardNumber) {
      description += `<p><strong>Card Number:</strong> ${card.cardNumber}</p>`;
    }
    
    if (card.description) {
      description += `<p><strong>Description:</strong> ${card.description}</p>`;
    }
    
    description += '<p>Fast and secure shipping with tracking included!</p>';
    description += '<p>Please contact us with any questions.</p>';
    
    return description;
  }

  // Convert base64 image to temporary URL (placeholder - would need actual image hosting)
  private convertBase64ToImageUrl(base64: string): string {
    // In production, this would upload to a CDN and return the URL
    // For now, return a placeholder that indicates image processing needed
    return 'https://via.placeholder.com/400x600?text=Card+Image';
  }

  // Filter categories to find trading card related ones
  private filterTradingCardCategories(categoryTree: any): EbayCategory[] {
    const tradingCardKeywords = ['trading', 'card', 'collectible', 'ccg', 'tcg'];
    const categories: EbayCategory[] = [];
    
    const searchCategories = (node: any, level: number = 0) => {
      if (node.categoryName) {
        const nameLower = node.categoryName.toLowerCase();
        const isRelevant = tradingCardKeywords.some(keyword => nameLower.includes(keyword));
        
        if (isRelevant) {
          categories.push({
            CategoryID: node.categoryId,
            CategoryName: node.categoryName,
            CategoryParentID: node.parentCategoryId,
            CategoryLevel: level,
            LeafCategory: !node.childCategoryTreeNodes || node.childCategoryTreeNodes.length === 0
          });
        }
      }
      
      if (node.childCategoryTreeNodes) {
        node.childCategoryTreeNodes.forEach((child: any) => {
          searchCategories(child, level + 1);
        });
      }
    };
    
    searchCategories(categoryTree);
    return categories;
  }

  // Generate secure state parameter for OAuth
  private generateSecureState(userId: string): string {
    const timestamp = Date.now().toString();
    const random = crypto.randomBytes(16).toString('hex');
    const data = `${userId}:${timestamp}:${random}`;
    return Buffer.from(data).toString('base64url');
  }

  // Verify state parameter
  verifyState(state: string, userId: string): boolean {
    try {
      const decoded = Buffer.from(state, 'base64url').toString();
      const [stateUserId, timestamp] = decoded.split(':');
      
      // Check if user ID matches and timestamp is within 1 hour
      const timestampNum = parseInt(timestamp);
      const now = Date.now();
      const oneHour = 60 * 60 * 1000;
      
      return stateUserId === userId && (now - timestampNum) < oneHour;
    } catch {
      return false;
    }
  }

  // Encrypt sensitive token data
  encryptToken(token: string): string {
    const key = process.env.ENCRYPTION_KEY || 'default-key-change-in-production';
    const cipher = crypto.createCipher('aes-256-cbc', key);
    let encrypted = cipher.update(token, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  // Decrypt sensitive token data
  decryptToken(encryptedToken: string): string {
    const key = process.env.ENCRYPTION_KEY || 'default-key-change-in-production';
    const decipher = crypto.createDecipher('aes-256-cbc', key);
    let decrypted = decipher.update(encryptedToken, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}

export const ebayService = new EbayService();