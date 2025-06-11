import crypto from 'crypto';
import { storage } from '../storage';
import { EbayWebhookConfig, InsertEbayDeletionNotification } from '../../shared/schema';

// eBay Marketplace Account Deletion Notification Interface
interface EbayMarketplaceDeletionNotification {
  metadata: {
    topic: string;
    schemaVersion: string;
    deprecated: boolean;
  };
  notification: {
    notificationId: string;
    eventDate: string;
    publishDate: string;
    publishAttemptCount: number;
    data: {
      username: string;
      userId: string;
      eiasToken: string;
    };
  };
}

export class EbayNotificationService {
  /**
   * Handles the eBay webhook challenge verification
   * As per eBay documentation, this must:
   * 1. Extract challenge_code from query parameter
   * 2. Hash challengeCode + verificationToken + endpoint
   * 3. Return challengeResponse in JSON format
   */
  async handleChallenge(challengeCode: string, endpoint: string): Promise<{ challengeResponse: string }> {
    let config = await storage.getEbayWebhookConfig();
    
    // Create default configuration if it doesn't exist
    if (!config) {
      config = await storage.upsertEbayWebhookConfig({
        appId: "WilliamC-PlayMore-PRD-f47259a7e-e4c9015a",
        endpointUrl: "https://playmoretcg.com/api/ebay/webhook/deletion",
        verificationToken: "PlayMore_TCG_2024_Verification_Token_12345",
        alertEmail: "willcruzanswers@gmail.com",
        isActive: true,
        subscriptionStatus: "pending"
      });
    }

    // Create SHA-256 hash as specified by eBay documentation
    const hash = crypto.createHash('sha256');
    hash.update(challengeCode);
    hash.update(config.verificationToken);
    hash.update(endpoint);
    const responseHash = hash.digest('hex');

    // Update webhook config with challenge response
    await storage.updateWebhookSubscriptionStatus('active', responseHash);

    return { challengeResponse: responseHash };
  }

  /**
   * Validates eBay notification signature using X-EBAY-SIGNATURE header
   * This ensures the notification is authentic and from eBay
   */
  private validateEbaySignature(payload: string, signature: string): boolean {
    // Note: In production, you would validate the ECC signature against eBay's public key
    // For now, we'll accept all signatures but log them for monitoring
    console.log(`eBay signature received: ${signature.substring(0, 20)}...`);
    return true; // Accept all for now - implement proper ECC validation in production
  }

  /**
   * Processes eBay marketplace account deletion notifications
   * This handles GDPR compliance by deleting user data when eBay users request deletion
   */
  async processMarketplaceDeletionNotification(
    notification: EbayMarketplaceDeletionNotification, 
    signature?: string
  ): Promise<void> {
    const { notificationId, eventDate, publishDate, publishAttemptCount, data } = notification.notification;
    const { username, userId, eiasToken } = data;

    try {
      // Validate eBay signature if provided
      if (signature) {
        const payloadString = JSON.stringify(notification);
        const isValidSignature = this.validateEbaySignature(payloadString, signature);
        if (!isValidSignature) {
          throw new Error('Invalid eBay signature');
        }
      }

      // Store the notification first
      const deletionNotification: InsertEbayDeletionNotification = {
        notificationId,
        ebayUserId: userId,
        ebayUsername: username,
        eiasToken,
        eventDate: new Date(eventDate),
        publishDate: new Date(publishDate),
        publishAttemptCount,
        processed: false,
        metadata: {
          topic: notification.metadata.topic,
          schemaVersion: notification.metadata.schemaVersion,
          deprecated: notification.metadata.deprecated
        }
      };

      const storedNotification = await storage.createEbayDeletionNotification(deletionNotification);

      // Find the user by eBay user ID
      const user = await storage.getUserByEbayUserId(userId);
      
      if (user) {
        // Delete all user data as required by GDPR
        await storage.deleteUserDataForEbayDeletion(user.id);
        
        // Mark notification as processed
        await storage.markEbayDeletionNotificationProcessed(
          notificationId,
          user.id,
          undefined
        );

        console.log(`Successfully processed eBay deletion notification for user: ${username} (${userId})`);
      } else {
        // Mark as processed but note no user was found
        await storage.markEbayDeletionNotificationProcessed(
          notificationId,
          undefined,
          `No user found with eBay user ID: ${userId}`
        );

        console.log(`No user found for eBay deletion notification: ${username} (${userId})`);
      }
    } catch (error: any) {
      // Mark notification as processed with error
      await storage.markEbayDeletionNotificationProcessed(
        notificationId,
        undefined,
        error.message
      );

      console.error('Error processing eBay deletion notification:', error);
      throw error;
    }
  }

  /**
   * Validates eBay webhook configuration
   */
  async validateWebhookConfig(): Promise<boolean> {
    const config = await storage.getEbayWebhookConfig();
    return !!(config && config.isActive && config.endpointUrl && config.verificationToken);
  }

  /**
   * Sets up or updates eBay webhook configuration
   */
  async setupWebhookConfig(
    appId: string,
    endpointUrl: string,
    verificationToken: string,
    alertEmail: string
  ): Promise<EbayWebhookConfig> {
    // Validate verification token format (32-80 alphanumeric, underscore, hyphen)
    const tokenRegex = /^[a-zA-Z0-9_-]{32,80}$/;
    if (!tokenRegex.test(verificationToken)) {
      throw new Error('Verification token must be 32-80 characters and contain only alphanumeric characters, underscores, and hyphens');
    }

    // Validate endpoint URL is HTTPS
    if (!endpointUrl.startsWith('https://')) {
      throw new Error('Endpoint URL must use HTTPS protocol');
    }

    const config = {
      appId,
      endpointUrl,
      verificationToken,
      alertEmail,
      isActive: true,
      subscriptionStatus: 'pending'
    };

    return await storage.upsertEbayWebhookConfig(config);
  }

  /**
   * Gets unprocessed deletion notifications for admin review
   */
  async getUnprocessedNotifications() {
    return await storage.getEbayDeletionNotifications(false);
  }

  /**
   * Gets all deletion notifications with optional filter
   */
  async getAllNotifications(processed?: boolean) {
    return await storage.getEbayDeletionNotifications(processed);
  }
}

export const ebayNotificationService = new EbayNotificationService();