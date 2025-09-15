import { dataAggregator } from './dataAggregator';
import { aiSynthesis } from './aiSynthesis';
import { getStorage } from '../storage';
import type { AggregatedData } from './dataAggregator';
import type { Trade, AiSynopsisPreferences } from '@shared/schema';

interface SynopsisResult {
  synopsis: any;
  metadata: {
    cached: boolean;
    qualityScore: number;
    sources: string[];
    generatedAt: string;
    dataFreshness: string;
  };
}

export class AISynopsisOrchestrator {
  async generateDailySynopsis(
    userId: string, 
    forceRefresh = false,
    includePersonalization = true
  ): Promise<SynopsisResult> {
    const today = new Date().toISOString().split('T')[0];
    const storage = await getStorage();
    
    try {
      // Check for cached synopsis first (unless force refresh)
      if (!forceRefresh) {
        const cached = await storage.getAiSynopsisCache(userId, today, includePersonalization);
        if (cached && cached.updatedAt && this.isCacheValid(cached.updatedAt)) {
          return {
            synopsis: cached.synopsisData,
            metadata: {
              cached: true,
              qualityScore: Number(cached.qualityScore),
              sources: cached.apiSourcesUsed,
              generatedAt: cached.updatedAt.toISOString(),
              dataFreshness: 'cached'
            }
          };
        }
      }

      // Collect fresh data from all APIs
      const aggregatedData = await dataAggregator.aggregateMarketData();
      
      // Get user preferences and trading history for personalization
      let userPreferences: AiSynopsisPreferences | undefined;
      let tradingHistory: Trade[] | undefined;
      
      if (includePersonalization) {
        userPreferences = await storage.getAiSynopsisPreferences(userId);
        if (!userPreferences) {
          // Create default preferences
          userPreferences = await storage.createOrUpdateAiSynopsisPreferences(userId, {
            autoRefresh: true,
            refreshInterval: 30,
            includePersonalization: true,
            preferredSources: ['all'],
            riskTolerance: 'medium'
          });
        }
        
        // Get recent trading history (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        tradingHistory = await storage.getTrades(userId, {
          startDate: thirtyDaysAgo.toISOString().split('T')[0],
          endDate: today,
          limit: 50
        });
      }

      // Generate AI synopsis
      let synopsis;
      try {
        synopsis = await aiSynthesis.generateSynopsis(
          aggregatedData,
          userPreferences,
          tradingHistory
        );
      } catch (aiError) {
        console.warn('AI synthesis failed, using fallback:', aiError);
        synopsis = await aiSynthesis.generateFallbackSynopsis(aggregatedData);
      }

      // Cache the result
      const cacheData = {
        userId,
        cacheKey: today,
        synopsisData: synopsis,
        rawData: aggregatedData,
        qualityScore: aggregatedData.metadata.qualityScore.toString(),
        apiSourcesUsed: this.extractSourceNames(aggregatedData),
        personalized: includePersonalization
      };

      await storage.createAiSynopsisCache(cacheData);

      // Clean up old cache entries (older than 30 days)
      await storage.deleteOldAiSynopsisCache(userId, 30);

      return {
        synopsis,
        metadata: {
          cached: false,
          qualityScore: aggregatedData.metadata.qualityScore,
          sources: this.extractSourceNames(aggregatedData),
          generatedAt: new Date().toISOString(),
          dataFreshness: aggregatedData.metadata.dataFreshness
        }
      };

    } catch (error) {
      console.error('Synopsis generation failed:', error);
      throw new Error(`Failed to generate synopsis: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getUserPreferences(userId: string): Promise<AiSynopsisPreferences> {
    const storage = await getStorage();
    let preferences = await storage.getAiSynopsisPreferences(userId);
    
    if (!preferences) {
      preferences = await storage.createOrUpdateAiSynopsisPreferences(userId, {
        autoRefresh: true,
        refreshInterval: 30,
        includePersonalization: true,
        preferredSources: ['all'],
        riskTolerance: 'medium'
      });
    }
    
    return preferences;
  }

  async updateUserPreferences(
    userId: string, 
    preferences: Partial<AiSynopsisPreferences>
  ): Promise<AiSynopsisPreferences> {
    const storage = await getStorage();
    // Remove fields that shouldn't be updated
    const { id, userId: _, createdAt, updatedAt, ...updateData } = preferences as any;
    
    return await storage.createOrUpdateAiSynopsisPreferences(userId, updateData);
  }

  async getApiHealth(): Promise<Record<string, any>> {
    try {
      const { apiManager } = await import('./dataAggregator');
      const healthData = await apiManager.checkAPIHealth();
      const statusData = apiManager.getApiStatus();
      
      return {
        health: healthData,
        status: statusData,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Health check failed',
        timestamp: new Date().toISOString()
      };
    }
  }

  async resetApiCircuitBreakers(): Promise<Record<string, any>> {
    try {
      const { apiManager } = await import('./dataAggregator');
      apiManager.resetCircuitBreakers();
      
      return {
        success: true,
        message: 'Circuit breakers reset successfully',
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Reset failed',
        timestamp: new Date().toISOString()
      };
    }
  }

  async getSynopsisHistory(userId: string, days = 7): Promise<any[]> {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toISOString().split('T')[0];

    // This would need a new storage method to get historical synopsis
    // For now, return empty array
    return [];
  }

  async generateWeeklySynopsis(
    userId: string,
    fromDate?: string,
    toDate?: string,
    forceRefresh = false,
    includePersonalization = true
  ): Promise<SynopsisResult & { weekRange: { from: string; to: string } }> {
    const storage = await getStorage();
    
    // Calculate week range (Monday to Sunday) if not provided
    const weekRange = this.getWeeklyDateRange(fromDate, toDate);
    const cacheKey = `${weekRange.from}_${weekRange.to}`;
    
    try {
      // Check for cached weekly synopsis first (unless force refresh)
      if (!forceRefresh) {
        const cached = await storage.getAiSynopsisCache(userId, cacheKey, includePersonalization);
        if (cached && cached.updatedAt && this.isCacheValid(cached.updatedAt, 'weekly')) {
          return {
            synopsis: cached.synopsisData,
            weekRange,
            metadata: {
              cached: true,
              qualityScore: Number(cached.qualityScore),
              sources: cached.apiSourcesUsed,
              generatedAt: cached.updatedAt.toISOString(),
              dataFreshness: 'cached'
            }
          };
        }
      }

      // Collect fresh data from all APIs with weekly focus
      const aggregatedData = await dataAggregator.aggregateMarketData();
      
      // Get user preferences and trading history for personalization
      let userPreferences: AiSynopsisPreferences | undefined;
      let tradingHistory: Trade[] | undefined;
      
      if (includePersonalization) {
        userPreferences = await storage.getAiSynopsisPreferences(userId);
        if (!userPreferences) {
          userPreferences = await storage.createOrUpdateAiSynopsisPreferences(userId, {
            autoRefresh: true,
            refreshInterval: 30,
            includePersonalization: true,
            preferredSources: ['all'],
            riskTolerance: 'medium'
          });
        }
        
        // Get trading history for the week plus last 2 weeks for context
        const twoWeeksAgo = new Date(weekRange.from);
        twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
        
        tradingHistory = await storage.getTrades(userId, {
          startDate: twoWeeksAgo.toISOString().split('T')[0],
          endDate: weekRange.to,
          limit: 100
        });
      }

      // Generate weekly AI synopsis with enhanced economic and earnings analysis
      let synopsis;
      try {
        synopsis = await aiSynthesis.generateWeeklySynopsis(
          aggregatedData,
          weekRange,
          userPreferences,
          tradingHistory
        );
      } catch (aiError) {
        console.warn('Weekly AI synthesis failed, using fallback:', aiError);
        synopsis = await aiSynthesis.generateWeeklyFallbackSynopsis(aggregatedData, weekRange);
      }

      // Cache the result
      const cacheData = {
        userId,
        cacheKey: cacheKey,
        synopsisData: synopsis,
        rawData: aggregatedData,
        qualityScore: aggregatedData.metadata.qualityScore.toString(),
        apiSourcesUsed: this.extractSourceNames(aggregatedData),
        personalized: includePersonalization
      };

      await storage.createAiSynopsisCache(cacheData);

      return {
        synopsis,
        weekRange,
        metadata: {
          cached: false,
          qualityScore: aggregatedData.metadata.qualityScore,
          sources: this.extractSourceNames(aggregatedData),
          generatedAt: new Date().toISOString(),
          dataFreshness: aggregatedData.metadata.dataFreshness
        }
      };

    } catch (error) {
      console.error('Weekly synopsis generation failed:', error);
      throw new Error(`Failed to generate weekly synopsis: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getWeeklyDateRange(fromDate?: string, toDate?: string): { from: string; to: string } {
    if (fromDate && toDate) {
      return { from: fromDate, to: toDate };
    }

    // Default to current week (Monday to Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
    
    // Calculate Monday of current week
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    
    // Calculate Sunday of current week
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    
    return {
      from: monday.toISOString().split('T')[0],
      to: sunday.toISOString().split('T')[0]
    };
  }

  private isCacheValid(updatedAt: Date, type: 'daily' | 'weekly' = 'daily'): boolean {
    const now = new Date();
    const cacheAge = now.getTime() - updatedAt.getTime();
    
    // Weekly cache is valid for 2 hours, daily for 30 minutes
    const maxAge = type === 'weekly' ? 2 * 60 * 60 * 1000 : 30 * 60 * 1000;
    
    return cacheAge < maxAge;
  }

  private extractSourceNames(data: AggregatedData): string[] {
    const sources = new Set<string>();
    
    // Extract unique source names from the data
    data.news.forEach(item => sources.add(item.source));
    data.economic.forEach(item => sources.add('Economic Calendar'));
    if (data.earnings.length > 0) sources.add('Earnings Calendar');
    if (data.sentiment.length > 0) sources.add('Market Sentiment');
    
    return Array.from(sources);
  }

  // Background refresh method (could be called by a cron job)
  async refreshAllUserSynopses(): Promise<void> {
    try {
      // This would get all users with auto-refresh enabled
      // For now, this is a placeholder
      console.log('Background refresh not implemented - would refresh all auto-refresh users');
    } catch (error) {
      console.error('Background refresh failed:', error);
    }
  }
}

export const aiSynopsisOrchestrator = new AISynopsisOrchestrator();