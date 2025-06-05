import { pgTable, text, serial, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const cardAnalyses = pgTable("card_analyses", {
  id: serial("id").primaryKey(),
  fileName: text("file_name").notNull(),
  cardName: text("card_name"),
  cardSet: text("card_set"),
  cardNumber: text("card_number"),
  rarity: text("rarity"),
  year: text("year"),
  condition: text("condition"),
  game: text("game"),
  language: text("language"),
  currentPrice: integer("current_price"), // in cents
  priceRange: jsonb("price_range").$type<{ low: number; high: number }>(),
  confidence: integer("confidence"), // percentage
  priceSources: jsonb("price_sources").$type<Array<{
    platform: string;
    price: number;
    date: string;
    condition: string;
    url?: string;
  }>>(),
  analysisData: jsonb("analysis_data").$type<{
    claudeResponse: string;
    searchResults: any[];
  }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCardAnalysisSchema = createInsertSchema(cardAnalyses).omit({
  id: true,
  createdAt: true,
});

export type InsertCardAnalysis = z.infer<typeof insertCardAnalysisSchema>;
export type CardAnalysis = typeof cardAnalyses.$inferSelect;

// API response types
export const cardIdentificationSchema = z.object({
  name: z.string(),
  set: z.string(),
  number: z.string().optional(),
  rarity: z.string().optional(),
  year: z.string().optional(),
  condition: z.string().optional(),
  game: z.string().optional(),
  language: z.string().optional(),
});

export const priceDataSchema = z.object({
  current: z.number(),
  range: z.object({
    low: z.number(),
    high: z.number(),
  }),
  confidence: z.number(),
  sources: z.array(z.object({
    platform: z.string(),
    price: z.number(),
    date: z.string(),
    condition: z.string(),
    url: z.string().optional(),
  })),
});

export const analysisResponseSchema = z.object({
  card: cardIdentificationSchema,
  pricing: priceDataSchema,
  analysisId: z.number(),
});

export type CardIdentification = z.infer<typeof cardIdentificationSchema>;
export type PriceData = z.infer<typeof priceDataSchema>;
export type AnalysisResponse = z.infer<typeof analysisResponseSchema>;
