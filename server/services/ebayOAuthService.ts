import { storage } from '../storage';
import crypto from 'crypto';

interface EbayTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  token_type: string;
  scope: string;
}

interface EbayUserProfile {
  userId: string;
  username: string;
  email?: string;
  registrationAddress?: {
    country: string;
    countryName: string;
  };
}

export class EbayOAuthService {
  private readonly clientId = process.env.EBAY_CLIENT_ID || 'WilliamC-PlayMore-PRD-f47259a7e-e4c9015a';
  private readonly baseUrl = 'https://api.ebay.com';
  private readonly authUrl = 'https://auth.ebay.com/oauth2/authorize';
  private readonly tokenUrl = 'https://api.ebay.com/identity/v1/oauth2/token';
  private readonly redirectUri = process.env.EBAY_REDIRECT_URI || 'https://playmoretcg.com/api/ebay/oauth/callback';

  /**
   * Generate eBay OAuth authorization URL
   */
  getAuthorizationUrl(state?: string): string {
    const scopes = [
      'https://api.ebay.com/oauth/api_scope',
      'https://api.ebay.com/oauth/api_scope/sell.marketing.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.marketing', 
      'https://api.ebay.com/oauth/api_scope/sell.inventory.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.inventory',
      'https://api.ebay.com/oauth/api_scope/sell.account.readonly',
      'https://api.ebay.com/oauth/api_scope/sell.account'
    ].join(' ');

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: this.redirectUri,
      scope: scopes,
      ...(state && { state })
    });

    return `${this.authUrl}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(code: string): Promise<EbayTokenResponse> {
    const clientSecret = process.env.EBAY_CLIENT_SECRET;
    if (!clientSecret) {
      throw new Error('eBay client secret not configured');
    }

    const credentials = Buffer.from(`${this.clientId}:${clientSecret}`).toString('base64');
    
    const response = await fetch(this.tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`eBay token exchange failed: ${error}`);
    }

    return await response.json();
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<EbayTokenResponse> {
    const clientSecret = process.env.EBAY_CLIENT_SECRET;
    if (!clientSecret) {
      throw new Error('eBay client secret not configured');
    }

    const credentials = Buffer.from(`${this.clientId}:${clientSecret}`).toString('base64');
    
    const response = await fetch(this.tokenUrl, {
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

  /**
   * Get eBay user profile
   */
  async getUserProfile(accessToken: string): Promise<EbayUserProfile> {
    const response = await fetch(`${this.baseUrl}/commerce/identity/v1/user/`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get eBay user profile: ${error}`);
    }

    return await response.json();
  }

  /**
   * Get user's eBay inventory items
   */
  async getInventoryItems(accessToken: string, limit = 25, offset = 0) {
    const response = await fetch(`${this.baseUrl}/sell/inventory/v1/inventory_item?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get eBay inventory: ${error}`);
    }

    return await response.json();
  }

  /**
   * Store eBay authentication data for user
   */
  async storeUserTokens(userId: string, tokenData: EbayTokenResponse, ebayProfile: EbayUserProfile): Promise<void> {
    const expiryDate = new Date(Date.now() + (tokenData.expires_in * 1000));
    
    // Encrypt tokens before storing (basic encryption - use proper encryption in production)
    const encryptedAccessToken = this.encryptToken(tokenData.access_token);
    const encryptedRefreshToken = this.encryptToken(tokenData.refresh_token);

    await storage.updateUserEbayInfo(userId, {
      ebayUserId: ebayProfile.userId,
      ebayToken: encryptedAccessToken,
      ebayTokenExpiry: expiryDate,
      ebayRefreshToken: encryptedRefreshToken,
      ebayStoreEnabled: true,
      ebayLastSync: new Date()
    });
  }

  /**
   * Get valid access token for user (refresh if needed)
   */
  async getValidAccessToken(userId: string): Promise<string | null> {
    const user = await storage.getUser(userId);
    if (!user?.ebayToken || !user?.ebayTokenExpiry) {
      return null;
    }

    // Check if token is still valid
    if (user.ebayTokenExpiry > new Date()) {
      return this.decryptToken(user.ebayToken);
    }

    // Token expired, try to refresh
    if (user.ebayRefreshToken) {
      try {
        const refreshToken = this.decryptToken(user.ebayRefreshToken);
        const newTokenData = await this.refreshAccessToken(refreshToken);
        
        const expiryDate = new Date(Date.now() + (newTokenData.expires_in * 1000));
        const encryptedAccessToken = this.encryptToken(newTokenData.access_token);
        const encryptedRefreshToken = this.encryptToken(newTokenData.refresh_token);

        await storage.updateUserEbayInfo(userId, {
          ebayToken: encryptedAccessToken,
          ebayTokenExpiry: expiryDate,
          ebayRefreshToken: encryptedRefreshToken,
          ebayLastSync: new Date()
        });

        return newTokenData.access_token;
      } catch (error) {
        console.error('Failed to refresh eBay token:', error);
        return null;
      }
    }

    return null;
  }

  /**
   * Basic token encryption (use proper encryption in production)
   */
  private encryptToken(token: string): string {
    const key = process.env.ENCRYPTION_KEY || 'playmoretcg-default-key-change-in-production';
    const cipher = crypto.createCipher('aes192', key);
    let encrypted = cipher.update(token, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  /**
   * Basic token decryption (use proper encryption in production)
   */
  private decryptToken(encryptedToken: string): string {
    const key = process.env.ENCRYPTION_KEY || 'playmoretcg-default-key-change-in-production';
    const decipher = crypto.createDecipher('aes192', key);
    let decrypted = decipher.update(encryptedToken, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}

export const ebayOAuthService = new EbayOAuthService();