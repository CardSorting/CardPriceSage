// Google Gemini Flash Card Identification Service
// Cost-effective alternative to Anthropic for card recognition

import { GoogleGenerativeAI } from "@google/generative-ai";
import { ICardIdentificationService } from '../domain/services/ICardIdentificationService';

// Simplified Card interface for identification results
interface IdentifiedCard {
  name: string;
  set: string;
  number: string;
  game: string;
  rarity: string;
  condition: string;
}

export class GoogleCardIdentificationService implements ICardIdentificationService {
  private genAI: GoogleGenerativeAI;

  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY!);
  }

  async identifyCard(imageBuffer: Buffer, mimeType: string): Promise<IdentifiedCard> {
    try {
      const model = this.genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `Analyze this trading card image and extract the following information in JSON format:

{
  "name": "exact card name",
  "set": "set name",
  "number": "card number (e.g., 027/165)",
  "game": "trading card game - CRITICAL FIELD",
  "rarity": "rarity (e.g., Common, Uncommon, Rare)",
  "condition": "estimated condition (Near Mint, Lightly Played, etc.)",
  "type": "card type (e.g., Pokemon, Creature, Spell)",
  "subtype": "subtype if applicable",
  "artist": "artist name if visible"
}

GAME IDENTIFICATION IS CRITICAL - Use these visual cues:
- Pokemon: Energy symbols (fire, water, grass, etc.), HP values, Pokeball symbols, "Pokemon" text
- Magic The Gathering: Mana symbols, tap symbols, planeswalker loyalty, specific frame design
- Yu-Gi-Oh: ATK/DEF values, star levels, distinctive card layout
- Dragon Ball Super: Power levels, energy costs, character artwork
- Digimon: DP values, digivolution costs, "Digimon" text

Look for publisher copyright text, game logos, and distinctive visual elements. The game field must be accurate for proper inventory organization.

Focus on accuracy and provide exact text as it appears on the card. If any field except game is not clearly visible, use "Unknown". For game, use visual cues even if text is unclear.`;

      const imagePart = {
        inlineData: {
          data: imageBuffer.toString('base64'),
          mimeType: mimeType
        }
      };

      const result = await model.generateContent([prompt, imagePart]);
      const response = await result.response;
      const text = response.text();

      // Parse JSON response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Failed to extract JSON from response');
      }

      const cardData = JSON.parse(jsonMatch[0]);

      return {
        name: cardData.name || 'Unknown Card',
        set: cardData.set || 'Unknown Set',
        number: cardData.number || 'Unknown',
        game: cardData.game || 'Pokemon',
        rarity: cardData.rarity || 'Unknown',
        condition: cardData.condition || 'Near Mint'
      };
    } catch (error) {
      console.error('Google card identification failed:', error);
      
      // Fallback card data
      return {
        name: 'Unknown Card',
        set: 'Unknown Set',
        number: 'Unknown',
        game: 'Pokemon',
        rarity: 'Unknown',
        condition: 'Near Mint'
      };
    }
  }
}