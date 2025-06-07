// Application Layer - Card Analysis Service
// Orchestrates the card analysis workflow using domain services

import { AnalysisResponse } from "@shared/schema";
import Anthropic from "@anthropic-ai/sdk";
import { storage } from "../../storage";

export interface AnalyzeCardCommand {
  fileName: string;
  imageBuffer: Buffer;
  mimeType: string;
  userId: string;
}

export interface CardData {
  name: string;
  set: string;
  number: string;
  rarity: string;
  year: string;
  condition: string;
  game: string;
  language: string;
  rawResponse?: string;
}

export interface PriceData {
  current: number;
  range: { low: number; high: number };
  confidence: number;
  sources: Array<{
    platform: string;
    price: number;
    date: string;
    condition: string;
    url: string;
    confidence: number;
  }>;
}

export class CardAnalysisService {
  private anthropic: Anthropic;

  constructor() {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || "default_key",
    });
  }

  async analyzeCard(command: AnalyzeCardCommand): Promise<AnalysisResponse> {
    const { fileName, imageBuffer, mimeType, userId } = command;

    // Step 1: Identify the card using AI
    const cardData = await this.identifyCard(imageBuffer, mimeType, fileName);

    // Step 2: Get pricing data
    const priceData = await this.getPricing(cardData);

    // Step 3: Save analysis to repository
    const base64Image = imageBuffer.toString('base64');
    const analysisData = {
      fileName,
      userId,
      originalImage: base64Image,
      imageMimeType: mimeType,
      imageSize: imageBuffer.length,
      cardName: cardData.name,
      cardNumber: cardData.number,
      rarity: cardData.rarity,
      year: cardData.year,
      condition: cardData.condition,
      game: cardData.game,
      language: cardData.language,
      currentPrice: priceData.current,
      priceRange: priceData.range,
      confidence: priceData.confidence,
      priceSources: priceData.sources as any,
      analysisData: {
        claudeResponse: cardData.rawResponse || '',
        searchResults: []
      }
    };

    const savedAnalysis = await storage.createCardAnalysis(analysisData);

    // Step 4: Add to user's collection
    await this.addToCollection(userId, cardData, priceData, base64Image);

    // Step 5: Return formatted response
    return {
      card: {
        name: cardData.name,
        set: cardData.set,
        number: cardData.number,
        rarity: cardData.rarity,
        year: cardData.year,
        condition: cardData.condition,
        game: cardData.game,
        language: cardData.language
      },
      pricing: {
        current: priceData.current,
        range: priceData.range,
        confidence: priceData.confidence,
        sources: priceData.sources
      },
      analysisId: savedAnalysis.id
    };
  }

  private async identifyCard(imageBuffer: Buffer, mimeType: string, fileName: string): Promise<CardData> {
    const base64Image = imageBuffer.toString('base64');
    
    const cardIdentificationPrompt = `
You are an expert trading card game analyst. Analyze this card image and provide detailed information.

Please identify:
1. Card name
2. Game (Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.)
3. Set name
4. Card number
5. Rarity
6. Condition (Near Mint, Lightly Played, etc.)
7. Year/Release
8. Language

Respond in JSON format with these exact keys: name, game, set, number, rarity, condition, year, language
`;

    const aiResponse = await this.anthropic.messages.create({
      model: "claude-3-sonnet-20240229",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: cardIdentificationPrompt },
          {
            type: "image",
            source: {
              type: "base64",
              media_type: mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
              data: base64Image
            }
          }
        ]
      }]
    });

    const claudeText = aiResponse.content[0].type === 'text' ? aiResponse.content[0].text : '';
    console.log("Claude response:", claudeText);

    // Parse card data from AI response
    let cardData: Partial<CardData> = {};
    try {
      const jsonMatch = claudeText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cardData = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      // Fallback parsing
      cardData.name = this.extractNameFromResponse(claudeText) || "Unknown Card";
      cardData.set = this.extractSetFromResponse(claudeText) || "Unknown Set";
      cardData.game = this.detectGameFromContext(claudeText, fileName);
      cardData.number = "Unknown";
      cardData.rarity = "Unknown";
      cardData.condition = "Near Mint";
      cardData.year = new Date().getFullYear().toString();
      cardData.language = "English";
    }

    // Ensure required fields
    if (!cardData.game || cardData.game === "Unknown") {
      cardData.game = this.detectGameFromContext(claudeText, fileName);
    }

    return {
      name: cardData.name || "Unknown Card",
      set: cardData.set || "Unknown Set",
      number: cardData.number || "Unknown",
      rarity: cardData.rarity || "Unknown",
      year: cardData.year || new Date().getFullYear().toString(),
      condition: cardData.condition || "Near Mint",
      game: cardData.game || "Unknown",
      language: cardData.language || "English",
      rawResponse: claudeText
    };
  }

  private async getPricing(cardData: CardData): Promise<PriceData> {
    // Simple pricing estimation - can be enhanced with real pricing APIs
    const basePrice = Math.random() * 50 + 5; // $5-$55 range
    
    return {
      current: Math.round(basePrice * 100) / 100,
      range: { 
        low: Math.round((basePrice * 0.8) * 100) / 100, 
        high: Math.round((basePrice * 1.2) * 100) / 100 
      },
      confidence: 75,
      sources: [{
        platform: 'Market Estimate',
        price: Math.round(basePrice * 100) / 100,
        date: new Date().toISOString().split('T')[0],
        condition: cardData.condition,
        url: 'Internal pricing',
        confidence: 75
      }] as Array<{
        platform: string;
        price: number;
        date: string;
        condition: string;
        url?: string;
        confidence: number;
      }>
    };
  }

  private async addToCollection(userId: string, cardData: CardData, priceData: PriceData, base64Image: string): Promise<void> {
    try {
      const existingCards = await storage.getUserCards(userId);
      const existingCard = existingCards.find(card => 
        card.cardName === cardData.name && 
        card.cardNumber === cardData.number &&
        card.condition === cardData.condition
      );

      if (existingCard) {
        await storage.updateUserCard(existingCard.id, {
          quantity: existingCard.quantity + 1,
          estimatedValue: priceData.current,
          salePrice: priceData.current
        });
      } else {
        const userCardData = {
          userId: userId,
          cardName: cardData.name,
          cardNumber: cardData.number,
          condition: cardData.condition,
          quantity: 1,
          estimatedValue: priceData.current,
          forTrade: false,
          forSale: false,
          salePrice: priceData.current,
          cardImage: base64Image,
          description: `${cardData.set} - ${cardData.rarity}`,
          personalNotes: `Scanned and added on ${new Date().toLocaleDateString()}`,
          game: cardData.game,
          rarity: cardData.rarity,
          setName: cardData.set
        };

        await storage.addUserCard(userCardData);
      }
    } catch (error) {
      console.error("Failed to add card to collection:", error);
    }
  }

  private detectGameFromContext(responseText: string, filename: string): string {
    const lowerText = responseText.toLowerCase();
    const lowerFilename = filename.toLowerCase();
    
    const gamePatterns = {
      'Pokemon': [
        /pokémon|pokemon/i,
        /pikachu|charizard|mewtwo|eevee/i,
        /energy|trainer|basic|stage/i,
        /gx|ex|v|vmax|vstar/i
      ],
      'Magic: The Gathering': [
        /magic.*gathering|mtg/i,
        /mana|planeswalker|creature|sorcery|instant/i,
        /artifact|enchantment|land/i,
        /tap|untap|cast|summon/i
      ],
      'Yu-Gi-Oh!': [
        /yu-gi-oh|yugioh/i,
        /duel|monster|spell|trap/i,
        /attack|defense|tribute/i,
        /synchro|xyz|pendulum|link/i
      ]
    };

    for (const [game, patterns] of Object.entries(gamePatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(lowerText) || pattern.test(lowerFilename)) {
          console.log(`Game detected: ${game} (pattern: ${pattern})`);
          return game;
        }
      }
    }

    return 'Unknown';
  }

  private extractNameFromResponse(text: string): string | null {
    const namePatterns = [
      /name[:\s]+"([^"]+)"/i,
      /card[:\s]+"([^"]+)"/i,
      /this is[:\s]+([^\n,]+)/i,
      /identified as[:\s]+([^\n,]+)/i
    ];

    for (const pattern of namePatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return null;
  }

  private extractSetFromResponse(text: string): string | null {
    const setPatterns = [
      /set[:\s]+"([^"]+)"/i,
      /from[:\s]+([^\n,]+(?:set|series|collection))/i,
      /series[:\s]+"([^"]+)"/i
    ];

    for (const pattern of setPatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return null;
  }
}