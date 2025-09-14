import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, and, between, sql, inArray } from "drizzle-orm";
import crypto from "crypto";
import { 
  users, trades, strategyTags, strategyCombinations, dailySummaries, importLogs,
  aiSynopsisCache, aiSynopsisPreferences, apiCallLogs,
  type User, type InsertUser, type Trade, type InsertTrade,
  type StrategyTag, type InsertStrategyTag, type StrategyCombination,
  type DailySummary, type ImportLog, type InsertImportLog,
  type AiSynopsisCache, type InsertAiSynopsisCache,
  type AiSynopsisPreferences, type InsertAiSynopsisPreferences,
  type ApiCallLog, type InsertApiCallLog
} from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});
const db = drizzle(pool);

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Trades
  getTrades(userId: string, filters?: {
    startDate?: string;
    endDate?: string;
    isActual?: boolean;
    strategyTags?: string[];
    symbol?: string;
    side?: string;
    limit?: number;
    offset?: number;
  }): Promise<Trade[]>;
  getTrade(id: string): Promise<Trade | undefined>;
  createTrade(trade: InsertTrade & { userId: string }): Promise<Trade>;
  updateTrade(id: string, trade: Partial<InsertTrade>): Promise<Trade | undefined>;
  deleteTrade(id: string): Promise<boolean>;
  
  // Strategy Tags
  getStrategyTags(userId: string): Promise<StrategyTag[]>;
  getStrategyTag(userId: string, tagName: string): Promise<StrategyTag | undefined>;
  createOrUpdateStrategyTag(userId: string, tagName: string, pnl: number, isWin: boolean): Promise<StrategyTag>;
  decrementStrategyTag(userId: string, tagName: string, pnl: number, isWin: boolean): Promise<void>;
  
  // Strategy Combinations
  getStrategyCombinations(userId: string, limit?: number): Promise<StrategyCombination[]>;
  createOrUpdateStrategyCombination(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<StrategyCombination>;
  decrementStrategyCombination(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<void>;
  
  // Daily Summaries
  getDailySummary(userId: string, date: string): Promise<DailySummary | undefined>;
  getDailySummaries(userId: string, startDate: string, endDate: string): Promise<DailySummary[]>;
  createOrUpdateDailySummary(userId: string, date: string): Promise<DailySummary>;
  
  // Import Logs
  getImportLogs(userId: string): Promise<ImportLog[]>;
  createImportLog(log: InsertImportLog & { userId: string }): Promise<ImportLog>;
  
  // Dashboard Stats
  getDashboardStats(userId: string, startDate?: string, endDate?: string): Promise<{
    totalPnl: number;
    winRate: number;
    totalTrades: number;
    actualTrades: number;
    documentedTrades: number;
    bestStrategy: string | null;
  }>;
  
  // AI Synopsis Cache
  getAiSynopsisCache(userId: string, cacheKey: string, personalized?: boolean): Promise<AiSynopsisCache | undefined>;
  createAiSynopsisCache(cache: InsertAiSynopsisCache & { userId: string }): Promise<AiSynopsisCache>;
  updateAiSynopsisCache(id: string, cache: Partial<InsertAiSynopsisCache>): Promise<AiSynopsisCache | undefined>;
  deleteOldAiSynopsisCache(userId: string, daysOld: number): Promise<void>;
  
  // AI Synopsis Preferences
  getAiSynopsisPreferences(userId: string): Promise<AiSynopsisPreferences | undefined>;
  createOrUpdateAiSynopsisPreferences(userId: string, preferences: InsertAiSynopsisPreferences): Promise<AiSynopsisPreferences>;
  
  // API Call Logs
  createApiCallLog(log: InsertApiCallLog): Promise<ApiCallLog>;
  getApiCallStats(apiName?: string, hours?: number): Promise<{ total: number; success: number; avgResponseTime: number }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  async getTrades(userId: string, filters?: {
    startDate?: string;
    endDate?: string;
    isActual?: boolean;
    strategyTags?: string[];
    symbol?: string;
    side?: string;
    limit?: number;
    offset?: number;
  }): Promise<Trade[]> {
    const conditions = [eq(trades.userId, userId)];
    
    if (filters?.startDate && filters?.endDate) {
      conditions.push(between(trades.tradeDate, filters.startDate, filters.endDate));
    }
    
    if (filters?.isActual !== undefined) {
      conditions.push(eq(trades.isActual, filters.isActual));
    }
    
    if (filters?.symbol) {
      conditions.push(eq(trades.symbol, filters.symbol));
    }
    
    if (filters?.side) {
      conditions.push(eq(trades.side, filters.side));
    }
    
    const qb = db.select().from(trades)
      .where(and(...conditions))
      .orderBy(desc(trades.createdAt));
    
    if (typeof filters?.limit === 'number' && typeof filters?.offset === 'number') {
      return await qb.limit(filters.limit).offset(filters.offset);
    }
    if (typeof filters?.limit === 'number') {
      return await qb.limit(filters.limit);
    }
    if (typeof filters?.offset === 'number') {
      return await qb.offset(filters.offset);
    }
    
    return await qb;
  }

  async getTrade(id: string): Promise<Trade | undefined> {
    const result = await db.select().from(trades).where(eq(trades.id, id)).limit(1);
    return result[0];
  }

  async createTrade(trade: InsertTrade & { userId: string }): Promise<Trade> {
    // Calculate P&L if exit price is provided
    const pnl = trade.exitPrice && trade.entryPrice ? 
      this.calculatePnl(
        Number(trade.entryPrice),
        Number(trade.exitPrice),
        trade.quantity,
        trade.side,
        Number(trade.commission || 0)
      ) : null;

    const result = await db.insert(trades).values({
      ...trade,
      pnl: pnl?.toString(),
    }).returning();

    const newTrade = result[0];

    // Update strategy tags and combinations
    if (trade.strategyTags && trade.strategyTags.length > 0) {
      const isWin = (pnl || 0) > 0;
      await this.updateStrategyAnalytics(trade.userId, trade.strategyTags, pnl || 0, isWin);
    }

    // Update daily summary
    await this.createOrUpdateDailySummary(trade.userId, trade.tradeDate);

    return newTrade;
  }

  async updateTrade(id: string, trade: Partial<InsertTrade>): Promise<Trade | undefined> {
    // Calculate P&L if prices are provided
    const pnl = trade.exitPrice && trade.entryPrice ? 
      this.calculatePnl(
        Number(trade.entryPrice),
        Number(trade.exitPrice),
        trade.quantity || 1,
        trade.side || 'long',
        Number(trade.commission || 0)
      ) : undefined;

    const updateData = { ...trade };
    if (pnl !== undefined) {
      updateData.pnl = pnl.toString();
    }

    const result = await db.update(trades)
      .set(updateData)
      .where(eq(trades.id, id))
      .returning();

    return result[0];
  }

  async deleteTrade(id: string): Promise<boolean> {
    // First get the trade to update strategy analytics
    const trade = await this.getTrade(id);
    if (!trade) return false;
    
    const result = await db.delete(trades).where(eq(trades.id, id));
    const success = (result.rowCount ?? 0) > 0;
    
    // Update strategy analytics if deletion was successful
    if (success && trade.userId && trade.strategyTags && trade.strategyTags.length > 0) {
      const pnl = Number(trade.pnl || 0);
      const isWin = pnl > 0;
      await this.decrementStrategyAnalytics(trade.userId, trade.strategyTags, pnl, isWin);
    }
    
    return success;
  }

  async getStrategyTags(userId: string): Promise<StrategyTag[]> {
    return await db.select().from(strategyTags)
      .where(eq(strategyTags.userId, userId))
      .orderBy(desc(strategyTags.usageCount));
  }

  async getStrategyTag(userId: string, tagName: string): Promise<StrategyTag | undefined> {
    const result = await db.select().from(strategyTags)
      .where(and(
        eq(strategyTags.userId, userId),
        eq(strategyTags.tagName, tagName)
      ))
      .limit(1);
    return result[0];
  }

  async createOrUpdateStrategyTag(userId: string, tagName: string, pnl: number, isWin: boolean): Promise<StrategyTag> {
    const existing = await this.getStrategyTag(userId, tagName);
    
    if (existing) {
      const result = await db.update(strategyTags)
        .set({ 
          usageCount: (existing.usageCount || 0) + 1,
          totalTrades: (existing.totalTrades || 0) + 1,
          totalPnl: (Number(existing.totalPnl || 0) + pnl).toString(),
          winCount: (existing.winCount || 0) + (isWin ? 1 : 0),
          updatedAt: new Date()
        })
        .where(eq(strategyTags.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(strategyTags)
        .values({
          userId,
          tagName,
          usageCount: 1,
          totalTrades: 1,
          totalPnl: pnl.toString(),
          winCount: isWin ? 1 : 0,
        })
        .returning();
      return result[0];
    }
  }

  async decrementStrategyTag(userId: string, tagName: string, pnl: number, isWin: boolean): Promise<void> {
    const existing = await this.getStrategyTag(userId, tagName);
    
    if (existing) {
      const result = await db.update(strategyTags)
        .set({ 
          usageCount: Math.max((existing.usageCount || 0) - 1, 0),
          totalTrades: Math.max((existing.totalTrades || 0) - 1, 0),
          totalPnl: (Number(existing.totalPnl || 0) - pnl).toString(),
          winCount: Math.max((existing.winCount || 0) - (isWin ? 1 : 0), 0),
          updatedAt: new Date()
        })
        .where(eq(strategyTags.id, existing.id));
    }
  }

  async getStrategyCombinations(userId: string, limit = 10): Promise<StrategyCombination[]> {
    return await db.select().from(strategyCombinations)
      .where(eq(strategyCombinations.userId, userId))
      .orderBy(desc(strategyCombinations.totalPnl))
      .limit(limit);
  }

  async createOrUpdateStrategyCombination(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<StrategyCombination> {
    const sortedTags = [...tags].sort();
    const combinationHash = this.hashTags(sortedTags);
    
    const existing = await db.select().from(strategyCombinations)
      .where(and(
        eq(strategyCombinations.userId, userId),
        eq(strategyCombinations.combinationHash, combinationHash)
      ))
      .limit(1);

    if (existing[0]) {
      const result = await db.update(strategyCombinations)
        .set({
          totalTrades: (existing[0].totalTrades || 0) + 1,
          totalPnl: (Number(existing[0].totalPnl || 0) + pnl).toString(),
          winCount: (existing[0].winCount || 0) + (isWin ? 1 : 0),
          updatedAt: new Date()
        })
        .where(eq(strategyCombinations.id, existing[0].id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(strategyCombinations)
        .values({
          userId,
          tagCombination: sortedTags,
          combinationHash,
          totalTrades: 1,
          totalPnl: pnl.toString(),
          winCount: isWin ? 1 : 0,
        })
        .returning();
      return result[0];
    }
  }

  async decrementStrategyCombination(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<void> {
    const sortedTags = [...tags].sort();
    const combinationHash = this.hashTags(sortedTags);
    
    const existing = await db.select().from(strategyCombinations)
      .where(and(
        eq(strategyCombinations.userId, userId),
        eq(strategyCombinations.combinationHash, combinationHash)
      ))
      .limit(1);

    if (existing[0]) {
      const result = await db.update(strategyCombinations)
        .set({
          totalTrades: Math.max((existing[0].totalTrades || 0) - 1, 0),
          totalPnl: (Number(existing[0].totalPnl || 0) - pnl).toString(),
          winCount: Math.max((existing[0].winCount || 0) - (isWin ? 1 : 0), 0),
          updatedAt: new Date()
        })
        .where(eq(strategyCombinations.id, existing[0].id));
    }
  }

  async getDailySummary(userId: string, date: string): Promise<DailySummary | undefined> {
    const result = await db.select().from(dailySummaries)
      .where(and(
        eq(dailySummaries.userId, userId),
        eq(dailySummaries.tradeDate, date)
      ))
      .limit(1);
    return result[0];
  }

  async getDailySummaries(userId: string, startDate: string, endDate: string): Promise<DailySummary[]> {
    return await db.select().from(dailySummaries)
      .where(and(
        eq(dailySummaries.userId, userId),
        between(dailySummaries.tradeDate, startDate, endDate)
      ))
      .orderBy(desc(dailySummaries.tradeDate));
  }

  async createOrUpdateDailySummary(userId: string, date: string): Promise<DailySummary> {
    // Get all trades for this date
    const dayTrades = await db.select().from(trades)
      .where(and(
        eq(trades.userId, userId),
        eq(trades.tradeDate, date)
      ));

    const actualTrades = dayTrades.filter(t => t.isActual === true);
    const documentedTrades = dayTrades.filter(t => t.isActual === false);

    const actualPnl = actualTrades.reduce((sum, t) => sum + Number(t.pnl || 0), 0);
    const documentedPnl = documentedTrades.reduce((sum, t) => sum + Number(t.pnl || 0), 0);
    const actualWins = actualTrades.filter(t => Number(t.pnl || 0) > 0).length;
    const documentedWins = documentedTrades.filter(t => Number(t.pnl || 0) > 0).length;

    const summaryData = {
      tradeDate: date,
      actualTradesCount: actualTrades.length,
      actualPnl: actualPnl.toString(),
      actualWins,
      documentedTradesCount: documentedTrades.length,
      documentedPnl: documentedPnl.toString(),
      documentedWins,
      totalTradesCount: dayTrades.length,
      totalPnl: (actualPnl + documentedPnl).toString(),
      totalWins: actualWins + documentedWins,
    };

    const existing = await this.getDailySummary(userId, date);
    
    if (existing) {
      const result = await db.update(dailySummaries)
        .set({ ...summaryData, updatedAt: new Date() })
        .where(eq(dailySummaries.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(dailySummaries)
        .values({ userId, ...summaryData })
        .returning();
      return result[0];
    }
  }

  async getImportLogs(userId: string): Promise<ImportLog[]> {
    return await db.select().from(importLogs)
      .where(eq(importLogs.userId, userId))
      .orderBy(desc(importLogs.createdAt));
  }

  async createImportLog(log: InsertImportLog & { userId: string }): Promise<ImportLog> {
    const result = await db.insert(importLogs).values(log).returning();
    return result[0];
  }

  async getDashboardStats(userId: string, startDate?: string, endDate?: string): Promise<{
    totalPnl: number;
    winRate: number;
    totalTrades: number;
    actualTrades: number;
    documentedTrades: number;
    bestStrategy: string | null;
  }> {
    const conditions = [eq(trades.userId, userId)];
    
    if (startDate && endDate) {
      conditions.push(between(trades.tradeDate, startDate, endDate));
    }

    const allTrades = await db.select().from(trades).where(and(...conditions));
    
    const totalPnl = allTrades.reduce((sum, t) => sum + Number(t.pnl || 0), 0);
    const totalTrades = allTrades.length;
    const actualTrades = allTrades.filter(t => t.isActual).length;
    const documentedTrades = allTrades.filter(t => !t.isActual).length;
    const wins = allTrades.filter(t => Number(t.pnl || 0) > 0).length;
    const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;

    // Get best strategy combination
    const combinations = await this.getStrategyCombinations(userId, 1);
    const bestStrategy = combinations[0]?.tagCombination.join(" + ") || null;

    return {
      totalPnl,
      winRate,
      totalTrades,
      actualTrades,
      documentedTrades,
      bestStrategy,
    };
  }

  private calculatePnl(entryPrice: number, exitPrice: number, quantity: number, side: string, commission: number): number {
    const priceDirection = side === 'long' ? 1 : -1;
    return (exitPrice - entryPrice) * quantity * priceDirection - commission;
  }

  private hashTags(tags: string[]): string {
    return Buffer.from(tags.join("|")).toString('base64').substring(0, 64);
  }

  private async updateStrategyAnalytics(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<void> {
    // Update individual tags
    for (const tag of tags) {
      await this.createOrUpdateStrategyTag(userId, tag, pnl, isWin);
    }

    // Generate all combinations
    const combinations = this.generateCombinations(tags);
    
    for (const combo of combinations) {
      await this.createOrUpdateStrategyCombination(userId, combo, pnl, isWin);
    }
  }

  private async decrementStrategyAnalytics(userId: string, tags: string[], pnl: number, isWin: boolean): Promise<void> {
    // Decrement individual tags
    for (const tag of tags) {
      await this.decrementStrategyTag(userId, tag, pnl, isWin);
    }

    // Generate all combinations
    const combinations = this.generateCombinations(tags);
    
    for (const combo of combinations) {
      await this.decrementStrategyCombination(userId, combo, pnl, isWin);
    }
  }

  private generateCombinations(tags: string[]): string[][] {
    const result: string[][] = [];
    
    for (let i = 1; i <= tags.length; i++) {
      this.getCombinations(tags, i, 0, [], result);
    }
    
    return result;
  }

  private getCombinations(arr: string[], size: number, start: number, current: string[], result: string[][]): void {
    if (current.length === size) {
      result.push([...current]);
      return;
    }
    
    for (let i = start; i < arr.length; i++) {
      current.push(arr[i]);
      this.getCombinations(arr, size, i + 1, current, result);
      current.pop();
    }
  }

  // AI Synopsis Cache methods
  async getAiSynopsisCache(userId: string, cacheKey: string, personalized = false): Promise<AiSynopsisCache | undefined> {
    const result = await db.select()
      .from(aiSynopsisCache)
      .where(and(
        eq(aiSynopsisCache.userId, userId),
        eq(aiSynopsisCache.cacheKey, cacheKey),
        eq(aiSynopsisCache.personalized, personalized)
      ))
      .limit(1);
    return result[0];
  }

  async createAiSynopsisCache(cache: InsertAiSynopsisCache & { userId: string }): Promise<AiSynopsisCache> {
    const result = await db.insert(aiSynopsisCache).values(cache).returning();
    return result[0];
  }

  async updateAiSynopsisCache(id: string, cache: Partial<InsertAiSynopsisCache>): Promise<AiSynopsisCache | undefined> {
    const result = await db.update(aiSynopsisCache)
      .set({ ...cache, updatedAt: sql`NOW()` })
      .where(eq(aiSynopsisCache.id, id))
      .returning();
    return result[0];
  }

  async deleteOldAiSynopsisCache(userId: string, daysOld: number): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    await db.delete(aiSynopsisCache)
      .where(and(
        eq(aiSynopsisCache.userId, userId),
        sql`${aiSynopsisCache.createdAt} < ${cutoffDate.toISOString()}`
      ));
  }

  // AI Synopsis Preferences methods
  async getAiSynopsisPreferences(userId: string): Promise<AiSynopsisPreferences | undefined> {
    const result = await db.select()
      .from(aiSynopsisPreferences)
      .where(eq(aiSynopsisPreferences.userId, userId))
      .limit(1);
    return result[0];
  }

  async createOrUpdateAiSynopsisPreferences(userId: string, preferences: InsertAiSynopsisPreferences): Promise<AiSynopsisPreferences> {
    const existing = await this.getAiSynopsisPreferences(userId);
    
    if (existing) {
      const result = await db.update(aiSynopsisPreferences)
        .set({ ...preferences, updatedAt: sql`NOW()` })
        .where(eq(aiSynopsisPreferences.userId, userId))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(aiSynopsisPreferences)
        .values({ ...preferences, userId })
        .returning();
      return result[0];
    }
  }

  // API Call Logs methods
  async createApiCallLog(log: InsertApiCallLog): Promise<ApiCallLog> {
    const result = await db.insert(apiCallLogs).values(log).returning();
    return result[0];
  }

  async getApiCallStats(apiName?: string, hours = 24): Promise<{ total: number; success: number; avgResponseTime: number }> {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - hours);
    
    const whereConds = [sql`${apiCallLogs.timestamp} >= ${cutoffTime.toISOString()}`];
    if (apiName) {
      whereConds.push(eq(apiCallLogs.apiName, apiName));
    }
    const conditions = and(...whereConds);

    const result = await db.select({
      total: sql<number>`COUNT(*)`,
      success: sql<number>`COUNT(CASE WHEN ${apiCallLogs.success} = true THEN 1 END)`,
      avgResponseTime: sql<number>`AVG(${apiCallLogs.responseTimeMs})`
    })
    .from(apiCallLogs)
    .where(conditions);

    return {
      total: Number(result[0]?.total || 0),
      success: Number(result[0]?.success || 0),
      avgResponseTime: Number(result[0]?.avgResponseTime || 0)
    };
  }
}

// Use database storage exclusively - no fallback
async function createStorage(): Promise<IStorage> {
  const dbStorage = new DatabaseStorage();
  console.log("Using DatabaseStorage exclusively - no fallback");
  return dbStorage;
}

let storageInstance: IStorage | null = null;

export async function getStorage(): Promise<IStorage> {
  if (!storageInstance) {
    storageInstance = await createStorage();
  }
  return storageInstance;
}