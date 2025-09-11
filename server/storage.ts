import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { eq, desc, and, between, sql, inArray } from "drizzle-orm";
import { 
  users, trades, strategyTags, strategyCombinations, dailySummaries, importLogs,
  type User, type InsertUser, type Trade, type InsertTrade,
  type StrategyTag, type InsertStrategyTag, type StrategyCombination,
  type DailySummary, type ImportLog, type InsertImportLog
} from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

const sql_client = neon(process.env.DATABASE_URL);
const db = drizzle(sql_client);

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
  createOrUpdateStrategyTag(userId: string, tagName: string): Promise<StrategyTag>;
  
  // Strategy Combinations
  getStrategyCombinations(userId: string, limit?: number): Promise<StrategyCombination[]>;
  createOrUpdateStrategyCombination(userId: string, tags: string[]): Promise<StrategyCombination>;
  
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
    
    let query = db.select().from(trades)
      .where(and(...conditions))
      .orderBy(desc(trades.createdAt));
    
    if (filters?.offset) {
      query = query.offset(filters.offset);
    }
    
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    
    return await query;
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
      await this.updateStrategyAnalytics(trade.userId, trade.strategyTags, pnl || 0, true);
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
    const result = await db.delete(trades).where(eq(trades.id, id));
    return result.rowCount > 0;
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

  async createOrUpdateStrategyTag(userId: string, tagName: string): Promise<StrategyTag> {
    const existing = await this.getStrategyTag(userId, tagName);
    
    if (existing) {
      const result = await db.update(strategyTags)
        .set({ 
          usageCount: (existing.usageCount || 0) + 1,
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
        })
        .returning();
      return result[0];
    }
  }

  async getStrategyCombinations(userId: string, limit = 10): Promise<StrategyCombination[]> {
    return await db.select().from(strategyCombinations)
      .where(eq(strategyCombinations.userId, userId))
      .orderBy(desc(strategyCombinations.totalPnl))
      .limit(limit);
  }

  async createOrUpdateStrategyCombination(userId: string, tags: string[]): Promise<StrategyCombination> {
    const sortedTags = [...tags].sort();
    const combinationHash = this.hashTags(sortedTags);
    
    const existing = await db.select().from(strategyCombinations)
      .where(and(
        eq(strategyCombinations.userId, userId),
        eq(strategyCombinations.combinationHash, combinationHash)
      ))
      .limit(1);

    if (existing[0]) {
      return existing[0];
    } else {
      const result = await db.insert(strategyCombinations)
        .values({
          userId,
          tagCombination: sortedTags,
          combinationHash,
        })
        .returning();
      return result[0];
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

    const actualTrades = dayTrades.filter(t => t.isActual);
    const documentedTrades = dayTrades.filter(t => !t.isActual);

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
      await this.createOrUpdateStrategyTag(userId, tag);
    }

    // Generate all combinations
    const combinations = this.generateCombinations(tags);
    
    for (const combo of combinations) {
      await this.createOrUpdateStrategyCombination(userId, combo);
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
}

class MemStorage implements IStorage {
  private users: User[] = [];
  private trades: Trade[] = [];
  private strategyTags: StrategyTag[] = [];
  private strategyCombinations: StrategyCombination[] = [];
  private dailySummaries: DailySummary[] = [];
  private importLogs: ImportLog[] = [];

  async getUser(id: string): Promise<User | undefined> {
    return this.users.find(u => u.id === id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return this.users.find(u => u.email === email);
  }

  async createUser(user: InsertUser): Promise<User> {
    const newUser: User = {
      id: crypto.randomUUID(),
      ...user,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.push(newUser);
    return newUser;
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
    let filteredTrades = this.trades.filter(t => t.userId === userId);

    if (filters?.startDate && filters?.endDate) {
      filteredTrades = filteredTrades.filter(t => 
        t.tradeDate >= filters.startDate! && t.tradeDate <= filters.endDate!
      );
    }

    if (filters?.isActual !== undefined) {
      filteredTrades = filteredTrades.filter(t => t.isActual === filters.isActual);
    }

    if (filters?.symbol) {
      filteredTrades = filteredTrades.filter(t => t.symbol === filters.symbol);
    }

    if (filters?.side) {
      filteredTrades = filteredTrades.filter(t => t.side === filters.side);
    }

    // Sort by creation date descending
    filteredTrades.sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());

    const offset = filters?.offset || 0;
    const limit = filters?.limit || filteredTrades.length;
    
    return filteredTrades.slice(offset, offset + limit);
  }

  async getTrade(id: string): Promise<Trade | undefined> {
    return this.trades.find(t => t.id === id);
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

    const newTrade: Trade = {
      id: crypto.randomUUID(),
      ...trade,
      exitPrice: trade.exitPrice || null,
      exitTime: trade.exitTime || null,
      commission: trade.commission || null,
      strategyTags: trade.strategyTags || null,
      pnl: pnl?.toString() || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.trades.push(newTrade);

    // Update strategy tags and combinations
    if (trade.strategyTags && trade.strategyTags.length > 0) {
      console.log('MemStorage: About to update strategy analytics with tags:', trade.strategyTags);
      await this.updateStrategyAnalytics(trade.userId, trade.strategyTags, pnl || 0, (pnl || 0) > 0);
      console.log('MemStorage: Strategy analytics updated. Current tags count:', this.strategyTags.length);
    }

    // Update daily summary
    await this.createOrUpdateDailySummary(trade.userId, trade.tradeDate);

    return newTrade;
  }

  async updateTrade(id: string, trade: Partial<InsertTrade>): Promise<Trade | undefined> {
    const existingIndex = this.trades.findIndex(t => t.id === id);
    if (existingIndex === -1) return undefined;

    const existing = this.trades[existingIndex];
    
    // Calculate P&L if prices are provided
    const pnl = trade.exitPrice && trade.entryPrice ? 
      this.calculatePnl(
        Number(trade.entryPrice),
        Number(trade.exitPrice),
        trade.quantity || existing.quantity,
        trade.side || existing.side,
        Number(trade.commission || existing.commission || 0)
      ) : undefined;

    const updatedTrade = {
      ...existing,
      ...trade,
      pnl: pnl !== undefined ? pnl.toString() : existing.pnl,
      updatedAt: new Date(),
    };

    this.trades[existingIndex] = updatedTrade;
    return updatedTrade;
  }

  async deleteTrade(id: string): Promise<boolean> {
    const index = this.trades.findIndex(t => t.id === id);
    if (index === -1) return false;
    this.trades.splice(index, 1);
    return true;
  }

  async getStrategyTags(userId: string): Promise<StrategyTag[]> {
    return this.strategyTags
      .filter(tag => tag.userId === userId)
      .sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0));
  }

  async getStrategyTag(userId: string, tagName: string): Promise<StrategyTag | undefined> {
    return this.strategyTags.find(tag => tag.userId === userId && tag.tagName === tagName);
  }

  async createOrUpdateStrategyTag(userId: string, tagName: string): Promise<StrategyTag> {
    const existing = await this.getStrategyTag(userId, tagName);
    
    if (existing) {
      const updatedTag = {
        ...existing,
        usageCount: (existing.usageCount || 0) + 1,
        updatedAt: new Date()
      };
      const index = this.strategyTags.findIndex(tag => tag.id === existing.id);
      this.strategyTags[index] = updatedTag;
      return updatedTag;
    } else {
      const newTag: StrategyTag = {
        id: crypto.randomUUID(),
        userId,
        tagName,
        usageCount: 1,
        totalTrades: 0,
        totalPnl: "0",
        winCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.strategyTags.push(newTag);
      return newTag;
    }
  }

  async getStrategyCombinations(userId: string, limit = 10): Promise<StrategyCombination[]> {
    return this.strategyCombinations
      .filter(combo => combo.userId === userId)
      .sort((a, b) => Number(b.totalPnl || 0) - Number(a.totalPnl || 0))
      .slice(0, limit);
  }

  async createOrUpdateStrategyCombination(userId: string, tags: string[]): Promise<StrategyCombination> {
    const sortedTags = [...tags].sort();
    const combinationHash = this.hashTags(sortedTags);
    
    const existing = this.strategyCombinations.find(combo => 
      combo.userId === userId && combo.combinationHash === combinationHash
    );

    if (existing) {
      return existing;
    } else {
      const newCombo: StrategyCombination = {
        id: crypto.randomUUID(),
        userId,
        tagCombination: sortedTags,
        combinationHash,
        totalTrades: 0,
        winCount: 0,
        totalPnl: "0",
        avgPnl: "0",
        winRate: "0",
        profitFactor: "0",
        actualTrades: 0,
        actualPnl: "0",
        documentedTrades: 0,
        documentedPnl: "0",
        updatedAt: new Date(),
      };
      this.strategyCombinations.push(newCombo);
      return newCombo;
    }
  }

  async getDailySummary(userId: string, date: string): Promise<DailySummary | undefined> {
    return this.dailySummaries.find(summary => 
      summary.userId === userId && summary.tradeDate === date
    );
  }

  async getDailySummaries(userId: string, startDate: string, endDate: string): Promise<DailySummary[]> {
    return this.dailySummaries
      .filter(summary => 
        summary.userId === userId && 
        summary.tradeDate >= startDate && 
        summary.tradeDate <= endDate
      )
      .sort((a, b) => new Date(b.tradeDate).getTime() - new Date(a.tradeDate).getTime());
  }

  async createOrUpdateDailySummary(userId: string, date: string): Promise<DailySummary> {
    // Get all trades for this date
    const dayTrades = this.trades.filter(t => t.userId === userId && t.tradeDate === date);

    const actualTrades = dayTrades.filter(t => t.isActual);
    const documentedTrades = dayTrades.filter(t => !t.isActual);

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
      topStrategies: [],
    };

    const existing = await this.getDailySummary(userId, date);
    
    if (existing) {
      const updatedSummary = { ...existing, ...summaryData, updatedAt: new Date() };
      const index = this.dailySummaries.findIndex(s => s.id === existing.id);
      this.dailySummaries[index] = updatedSummary;
      return updatedSummary;
    } else {
      const newSummary: DailySummary = {
        id: crypto.randomUUID(),
        userId,
        ...summaryData,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.dailySummaries.push(newSummary);
      return newSummary;
    }
  }

  async getImportLogs(userId: string): Promise<ImportLog[]> {
    return this.importLogs
      .filter(log => log.userId === userId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async createImportLog(log: InsertImportLog & { userId: string }): Promise<ImportLog> {
    const newLog: ImportLog = {
      id: crypto.randomUUID(),
      ...log,
      errorDetails: log.errorDetails || null,
      createdAt: new Date(),
    };
    this.importLogs.push(newLog);
    return newLog;
  }

  async getDashboardStats(userId: string, startDate?: string, endDate?: string): Promise<{
    totalPnl: number;
    winRate: number;
    totalTrades: number;
    actualTrades: number;
    documentedTrades: number;
    bestStrategy: string | null;
  }> {
    let trades = this.trades.filter(t => t.userId === userId);
    
    if (startDate && endDate) {
      trades = trades.filter(t => t.tradeDate >= startDate && t.tradeDate <= endDate);
    }

    const totalPnl = trades.reduce((sum, t) => sum + Number(t.pnl || 0), 0);
    const totalTrades = trades.length;
    const actualTrades = trades.filter(t => t.isActual).length;
    const documentedTrades = trades.filter(t => !t.isActual).length;
    const wins = trades.filter(t => Number(t.pnl || 0) > 0).length;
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
      await this.createOrUpdateStrategyTag(userId, tag);
    }

    // Generate all combinations
    const combinations = this.generateCombinations(tags);
    
    for (const combo of combinations) {
      await this.createOrUpdateStrategyCombination(userId, combo);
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
}

// Use database storage when available, fallback to memory storage
async function createStorage(): Promise<IStorage> {
  try {
    const dbStorage = new DatabaseStorage();
    // Test connection with a simple query
    await dbStorage.getUser("test-connection");
    console.log("Database connected successfully, using DatabaseStorage");
    return dbStorage;
  } catch (error) {
    console.log("Database connection failed, falling back to MemStorage:", error.message);
    return new MemStorage();
  }
}

export const storage = await createStorage();
