import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, uuid, date, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").default(sql`NOW()`),
  updatedAt: timestamp("updated_at").default(sql`NOW()`),
});

// Trades table
export const trades = pgTable("trades", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  
  // Trade Details
  symbol: varchar("symbol", { length: 50 }).notNull(),
  side: varchar("side", { length: 10 }).notNull(), // 'long' or 'short'
  quantity: integer("quantity").notNull(),
  entryPrice: decimal("entry_price", { precision: 10, scale: 4 }).notNull(),
  exitPrice: decimal("exit_price", { precision: 10, scale: 4 }),
  
  // Timing
  entryTime: timestamp("entry_time").notNull(),
  exitTime: timestamp("exit_time"),
  tradeDate: date("trade_date").notNull(),
  
  // Financial
  pnl: decimal("pnl", { precision: 10, scale: 2 }),
  commission: decimal("commission", { precision: 8, scale: 2 }).default("0"),
  
  // Strategy & Classification
  strategyTags: text("strategy_tags").array().default(sql`'{}'`),
  isActual: boolean("is_actual").default(true),
  
  // Notes & Analysis
  notes: text("notes"),
  setupScreenshotUrl: text("setup_screenshot_url"),
  resultScreenshotUrl: text("result_screenshot_url"),
  
  // Metadata
  createdAt: timestamp("created_at").default(sql`NOW()`),
  updatedAt: timestamp("updated_at").default(sql`NOW()`),
});

// Strategy tags table
export const strategyTags = pgTable("strategy_tags", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  tagName: varchar("tag_name", { length: 100 }).notNull(),
  usageCount: integer("usage_count").default(1),
  totalTrades: integer("total_trades").default(0),
  totalPnl: decimal("total_pnl", { precision: 10, scale: 2 }).default("0"),
  winCount: integer("win_count").default(0),
  createdAt: timestamp("created_at").default(sql`NOW()`),
  updatedAt: timestamp("updated_at").default(sql`NOW()`),
});

// Strategy combinations table
export const strategyCombinations = pgTable("strategy_combinations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  tagCombination: text("tag_combination").array().notNull(),
  combinationHash: varchar("combination_hash", { length: 64 }).notNull(),
  
  // Performance metrics
  totalTrades: integer("total_trades").default(0),
  winCount: integer("win_count").default(0),
  totalPnl: decimal("total_pnl", { precision: 10, scale: 2 }).default("0"),
  avgPnl: decimal("avg_pnl", { precision: 10, scale: 2 }).default("0"),
  winRate: decimal("win_rate", { precision: 5, scale: 2 }).default("0"),
  profitFactor: decimal("profit_factor", { precision: 8, scale: 4 }).default("0"),
  
  // Breakdown by actual vs documented
  actualTrades: integer("actual_trades").default(0),
  actualPnl: decimal("actual_pnl", { precision: 10, scale: 2 }).default("0"),
  documentedTrades: integer("documented_trades").default(0),
  documentedPnl: decimal("documented_pnl", { precision: 10, scale: 2 }).default("0"),
  
  updatedAt: timestamp("updated_at").default(sql`NOW()`),
});

// Daily summaries table
export const dailySummaries = pgTable("daily_summaries", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  tradeDate: date("trade_date").notNull(),
  
  // Actual trades
  actualTradesCount: integer("actual_trades_count").default(0),
  actualPnl: decimal("actual_pnl", { precision: 10, scale: 2 }).default("0"),
  actualWins: integer("actual_wins").default(0),
  
  // Documented trades
  documentedTradesCount: integer("documented_trades_count").default(0),
  documentedPnl: decimal("documented_pnl", { precision: 10, scale: 2 }).default("0"),
  documentedWins: integer("documented_wins").default(0),
  
  // Combined
  totalTradesCount: integer("total_trades_count").default(0),
  totalPnl: decimal("total_pnl", { precision: 10, scale: 2 }).default("0"),
  totalWins: integer("total_wins").default(0),
  
  // Most used strategies for the day
  topStrategies: text("top_strategies").array().default(sql`'{}'`),
  
  createdAt: timestamp("created_at").default(sql`NOW()`),
  updatedAt: timestamp("updated_at").default(sql`NOW()`),
});

// CSV import logs table
export const importLogs = pgTable("import_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  filename: varchar("filename", { length: 255 }).notNull(),
  rowsProcessed: integer("rows_processed").notNull(),
  rowsImported: integer("rows_imported").notNull(),
  rowsFailed: integer("rows_failed").notNull(),
  errorDetails: jsonb("error_details"),
  importType: varchar("import_type", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").default(sql`NOW()`),
});

// Schema exports
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTradeSchema = createInsertSchema(trades).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStrategyTagSchema = createInsertSchema(strategyTags).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStrategyCombinationSchema = createInsertSchema(strategyCombinations).omit({
  id: true,
  userId: true,
  updatedAt: true,
});

export const insertDailySummarySchema = createInsertSchema(dailySummaries).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImportLogSchema = createInsertSchema(importLogs).omit({
  id: true,
  userId: true,
  createdAt: true,
});

// AI Synopsis cache table (simplified)
export const aiSynopsisCache = pgTable("ai_synopsis_cache", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  synopsisData: jsonb("synopsis_data").notNull(),
  researchQualityScore: decimal("research_quality_score", { precision: 3, scale: 2 }).default("0.8"),
  generatedAt: timestamp("generated_at").default(sql`NOW()`),
  expiresAt: timestamp("expires_at").notNull(),
});

// User preferences for synopsis (simplified)
export const synopsisPreferences = pgTable("synopsis_preferences", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  includeEarnings: boolean("include_earnings").default(true),
  includeEconomicEvents: boolean("include_economic_events").default(true),
  includeFedSpeakers: boolean("include_fed_speakers").default(true),
  riskTolerance: varchar("risk_tolerance", { length: 20 }).default("medium"),
  preferredMarkets: text("preferred_markets").array().default(sql`ARRAY['US', 'EU']`),
  autoRefresh: boolean("auto_refresh").default(true),
  refreshInterval: integer("refresh_interval").default(120), // minutes
});

// Chart preferences for the charting module
export const chartPreferences = pgTable("chart_preferences", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).unique(),
  lastSymbol: varchar("last_symbol", { length: 10 }).default("ES"),
  contractType: varchar("contract_type", { length: 10 }).default("mini"), // "mini" or "micro"
  timeframe: varchar("timeframe", { length: 5 }).default("5m"), // "1m", "5m", "15m", "1h", "1d"
  indicators: jsonb("indicators").default(sql`'{"volume": true, "sma20": false, "sma50": true, "rsi": true}'`),
  chartZoom: real("chart_zoom").default(1.0),
  scrollPosition: real("scroll_position").default(0.0),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`),
});

// Schema exports for AI Synopsis
export const insertAiSynopsisCacheSchema = createInsertSchema(aiSynopsisCache).omit({
  id: true,
  generatedAt: true,
});

export const insertSynopsisPreferencesSchema = createInsertSchema(synopsisPreferences).omit({
  id: true,
  userId: true,
});

export const insertChartPreferencesSchema = createInsertSchema(chartPreferences).omit({
  id: true,
  userId: true,
  updatedAt: true,
});

// Type exports
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Trade = typeof trades.$inferSelect;
export type InsertTrade = z.infer<typeof insertTradeSchema>;

export type StrategyTag = typeof strategyTags.$inferSelect;
export type InsertStrategyTag = z.infer<typeof insertStrategyTagSchema>;

export type StrategyCombination = typeof strategyCombinations.$inferSelect;
export type InsertStrategyCombination = z.infer<typeof insertStrategyCombinationSchema>;

export type DailySummary = typeof dailySummaries.$inferSelect;
export type InsertDailySummary = z.infer<typeof insertDailySummarySchema>;

export type ImportLog = typeof importLogs.$inferSelect;
export type InsertImportLog = z.infer<typeof insertImportLogSchema>;

export type AiSynopsisCache = typeof aiSynopsisCache.$inferSelect;
export type InsertAiSynopsisCache = z.infer<typeof insertAiSynopsisCacheSchema>;

export type SynopsisPreferences = typeof synopsisPreferences.$inferSelect;
export type InsertSynopsisPreferences = z.infer<typeof insertSynopsisPreferencesSchema>;

export type ChartPreferences = typeof chartPreferences.$inferSelect;
export type InsertChartPreferences = z.infer<typeof insertChartPreferencesSchema>;
