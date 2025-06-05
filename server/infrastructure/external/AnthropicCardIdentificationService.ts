// Infrastructure Implementation - External service adapter
import Anthropic from '@anthropic-ai/sdk';
import { ICardIdentificationService } from '../../domain/services/ICardIdentificationService';
import { Card } from '../../domain/entities/Card';

export class AnthropicCardIdentificationService implements ICardIdentificationService {
  private readonly anthropic: Anthropic;

  constructor(apiKey: string) {
    this.anthropic = new Anthropic({ apiKey });
  }

  async identifyCard(imageBuffer: Buffer, mimeType: string): Promise<Card> {
    const base64Image = imageBuffer.toString('base64');

    const response = await this.anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: this.buildPrompt()
          },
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

    const claudeText = (response.content[0] as any).text;
    return this.parseCardData(claudeText);
  }

  private buildPrompt(): string {
    return `Please analyze this trading card image with extreme attention to detail and provide:

1. **Card name** - The exact name as printed on the card
2. **Set name** - The full set name (look for set symbols, copyright text, or set indicators)
3. **Card number** - Look carefully for numbers like "25/102", "4/102", etc. (usually bottom right corner)
4. **Rarity** - Look for rarity symbols: circle (common), diamond (uncommon), star (rare), or special symbols
5. **Condition** - Assess visible wear: Mint, Near Mint, Lightly Played, Moderately Played, Heavily Played, Damaged
6. **Year/release period** - Look for copyright dates or set release information
7. **Game** - Pokemon, Magic: The Gathering, Yu-Gi-Oh!, etc.
8. **Language** - Language of the card text

IMPORTANT: Look very carefully at:
- Bottom right corner for card numbers (like "25/102", "065/202")
- Set symbols or logos that indicate the specific set
- Rarity symbols (usually near the card number)
- Any visible text that mentions set names
- Copyright information for years
- Look for set codes like "SWSH01", "SV", "PAL", etc.
- Common Pokemon sets: "Sword & Shield Base Set", "Scarlet & Violet", "Paldea Evolved", etc.

For Pokemon cards specifically:
- If you see "065/202" that's likely from "Sword & Shield Base Set"
- Look for expansion symbols and set indicators
- Check the bottom of the card for set information

Respond in JSON format with these exact keys: name, set, number, rarity, condition, year, game, language. 

Be as specific as possible with set names. If you can identify the set from the card number pattern or symbols, include the full set name.`;
  }

  private parseCardData(claudeText: string): Card {
    try {
      const jsonMatch = claudeText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          name: parsed.name || "Unknown Card",
          set: parsed.set || "Unknown Set",
          number: parsed.number,
          rarity: parsed.rarity,
          condition: parsed.condition,
          year: parsed.year,
          game: parsed.game,
          language: parsed.language
        };
      }
      throw new Error("No JSON found in response");
    } catch (error) {
      console.error("Failed to parse card identification response:", error);
      return {
        name: "Unknown Card",
        set: "Unknown Set"
      };
    }
  }
}