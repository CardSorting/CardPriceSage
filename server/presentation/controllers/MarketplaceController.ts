// Presentation Layer - Marketplace Controller
// Handles HTTP requests for marketplace operations

import { Request, Response } from "express";
import { MarketplaceService } from "../../application/services/MarketplaceService";

export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  async getProductDetails(req: Request, res: Response): Promise<void> {
    try {
      const productId = parseInt(req.params.id);
      if (isNaN(productId)) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }

      const product = await this.marketplaceService.getProductDetails(productId);
      
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      res.json(product);
    } catch (error: any) {
      console.error("Error fetching product details:", error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  }

  async getMarketplaceListings(req: Request, res: Response): Promise<void> {
    try {
      const cards = await this.marketplaceService.getMarketplaceListings();
      res.json(cards);
    } catch (error: any) {
      console.error("Failed to get marketplace cards:", error);
      res.status(500).json({ error: "Failed to fetch marketplace" });
    }
  }

  async getRecommendations(req: Request, res: Response): Promise<void> {
    try {
      const recommendations = await this.marketplaceService.getRecommendations();
      res.json(recommendations);
    } catch (error: any) {
      console.error("Failed to get recommendations:", error);
      res.status(500).json({ error: "Failed to fetch recommendations" });
    }
  }
}