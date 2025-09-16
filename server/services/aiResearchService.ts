import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { aiSynopsisCache, synopsisPreferences } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import crypto from 'crypto';
import type { SynopsisPreferences } from '@shared/schema';

interface SynopsisResponse {
  date: string;
  timestamp: string;
  marketEnvironment: {
    summary: string;
    sentiment: "Bullish" | "Bearish" | "Neutral" | "Mixed";
    vixLevel?: string;
    keyThemes: string[];
  };
  economicEvents: Array<{
    time: string;
    event: string;
    impact: "High" | "Medium" | "Low";
    consensus: string;
    previous: string;
    scenarios: {
      beat: string;
      miss: string;
    };
  }>;
  earnings: Array<{
    symbol: string;
    company: string;
    date: string;
    time: string;
    epsEstimate: string;
    revenueEstimate: string;
    keyFocus: string;
  }>;
  tradingBias: {
    recommendation: string;
    favoredSetups: string[];
    sectorsToWatch: string[];
    levelsToWatch: string[];
  };
  riskFactors: string[];
  qualityScore: number;
}

export class AIResearchService {
  private anthropic: Anthropic;
  private cache = new Map<string, any>();

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
  }

  async generateDailySynopsis(userId: string, forceRefresh = false, updateContext?: any): Promise<SynopsisResponse> {
    const { smartUpdateService } = await import('./smartUpdateService');
    const today = this.getToday();
    
    // Smart update decision
    const updateDecision = smartUpdateService.shouldUpdate(forceRefresh);
    
    if (!updateDecision.shouldUpdate) {
      // Return cached version
      const cached = await this.getCachedSynopsis(userId, today);
      if (cached && this.isCacheValid(cached)) {
        console.log(`📋 Using cached synopsis (reason: ${updateDecision.reason})`);
        return cached.synopsisData as SynopsisResponse;
      }
    }

    console.log(`🔄 Generating new synopsis (reason: ${updateDecision.reason})`);

    // Generate new synopsis with context
    const synopsis = await this.researchAndGenerate(userId, updateContext);
    
    // Cache result with smart TTL
    await this.cacheSynopsis(userId, today, synopsis, updateDecision.ttl);
    
    return synopsis;
  }

  private async researchAndGenerate(userId: string, updateContext?: any): Promise<SynopsisResponse> {
    const userPrefs = await this.getUserPreferences(userId);
    const prompt = this.buildResearchPrompt(userPrefs, updateContext);

    try {
      const response = await this.anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 2000,
        messages: [{
          role: "user",
          content: prompt
        }]
      });

      const textContent = response.content.find(c => c.type === 'text')?.text;
      if (!textContent) {
        throw new Error('No text content in AI response');
      }

      return this.parseAndValidateResponse(textContent);
    } catch (error) {
      console.error('AI research failed:', error);
      throw new Error(`AI research failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private buildResearchPrompt(userPreferences: SynopsisPreferences, updateContext?: any): string {
    const today = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric', 
      month: 'long',
      day: 'numeric'
    });

    let contextualInstructions = '';
    
    if (updateContext) {
      if (updateContext.type === 'pre_event') {
        contextualInstructions = `
SPECIAL FOCUS - PRE-EVENT ANALYSIS:
The ${updateContext.eventName} is scheduled for ${updateContext.eventTime} today.
- Consensus: ${updateContext.consensus}
- Previous: ${updateContext.previous}
- Provide detailed beat/miss scenarios with specific market reactions
- Focus on positioning ahead of this event
- Include volatility expectations and key levels to watch
`;
      } else if (updateContext.type === 'post_event') {
        contextualInstructions = `
BREAKING - POST-EVENT ANALYSIS:
${updateContext.eventName} RESULTS JUST RELEASED:
- Actual: ${updateContext.actual}
- Consensus: ${updateContext.consensus} 
- Result: ${updateContext.beatMiss.toUpperCase()}
- Market Impact: ${updateContext.impact}

IMMEDIATE ANALYSIS REQUIRED:
- Analyze why the market reacted this way
- Update trading bias based on actual results
- Provide immediate trading opportunities
- Reassess economic outlook based on this data
`;
      }
    }

    return `
You are a professional trading analyst. Research and create a comprehensive market synopsis for ${today}.

${contextualInstructions}

RESEARCH REQUIREMENTS:
You need to find current, accurate information about:

1. TODAY'S ECONOMIC EVENTS:
   - Search for scheduled US economic data releases for today
   - Find consensus forecasts vs previous values
   - Include ANY ACTUAL RESULTS that have been released
   - Identify HIGH IMPACT events only

2. THIS WEEK'S MAJOR EARNINGS:
   - Focus on S&P 500 companies only
   - Include EPS estimates and revenue expectations
   - Note any actual results vs estimates

3. CURRENT MARKET CONDITIONS:
   - Current market sentiment and VIX level
   - Any breaking market-moving news
   - Fed speakers or monetary policy updates
   - Real-time market reactions to recent events

4. MARKET ANALYSIS:
   - Provide beat/miss scenarios for upcoming events
   - Analyze actual results vs expectations for completed events
   - Assess current market positioning
   - Identify key risk factors

OUTPUT FORMAT (STRICT JSON):
{
  "date": "${today}",
  "timestamp": "${new Date().toISOString()}",
  "marketEnvironment": {
    "summary": "2-3 sentence overview of current market conditions",
    "sentiment": "Bullish|Bearish|Neutral|Mixed",
    "vixLevel": "Current VIX level if available",
    "keyThemes": ["theme1", "theme2", "theme3"]
  },
  "economicEvents": [
    {
      "time": "HH:MM AM/PM EST",
      "event": "Event Name",
      "impact": "High|Medium|Low", 
      "consensus": "Expected value",
      "previous": "Previous value",
      "scenarios": {
        "beat": "What happens if data beats expectations",
        "miss": "What happens if data misses expectations"
      }
    }
  ],
  "earnings": [
    {
      "symbol": "TICKER",
      "company": "Company Name",
      "date": "Day of week",
      "time": "Before Open|After Close|During Market",
      "epsEstimate": "$X.XX",
      "revenueEstimate": "$XXX billion",
      "keyFocus": "What investors are watching for"
    }
  ],
  "tradingBias": {
    "recommendation": "Overall trading approach for the day",
    "favoredSetups": ["setup1", "setup2"],
    "sectorsToWatch": ["sector1", "sector2"],
    "levelsToWatch": ["support/resistance levels if relevant"]
  },
  "riskFactors": [
    "Primary risk concern",
    "Secondary risk concern"
  ],
  "qualityScore": 0.85
}

CRITICAL REQUIREMENTS:
- Only include HIGH IMPACT economic events
- Focus on actionable trading insights
- Provide realistic beat/miss scenarios
- Return valid JSON only
- No markdown formatting
- Use current data from today's searches

User Preferences:
- Include earnings: ${userPreferences.includeEarnings}
- Include economic events: ${userPreferences.includeEconomicEvents}
- Include Fed speakers: ${userPreferences.includeFedSpeakers}
- Risk tolerance: ${userPreferences.riskTolerance}
- Preferred markets: ${userPreferences.preferredMarkets.join(', ')}
`;
  }

  private parseAndValidateResponse(response: string): SynopsisResponse {
    try {
      // Clean response and extract JSON
      const cleanResponse = response.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) {
        throw new Error('No valid JSON found in AI response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate required structure
      this.validateSynopsisStructure(parsed);
      
      // Add metadata
      parsed.generatedAt = new Date().toISOString();
      parsed.source = 'AI Research Agent';
      
      return parsed;
    } catch (error) {
      console.error('Failed to parse AI response:', error);
      throw new Error(`Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private validateSynopsisStructure(synopsis: any): void {
    const required = ['date', 'marketEnvironment', 'economicEvents', 'earnings', 'tradingBias', 'riskFactors'];
    
    for (const field of required) {
      if (!synopsis[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    // Validate nested structures
    if (!synopsis.marketEnvironment.summary || !synopsis.marketEnvironment.sentiment) {
      throw new Error('Invalid marketEnvironment structure');
    }

    if (!Array.isArray(synopsis.economicEvents) || !Array.isArray(synopsis.earnings) || !Array.isArray(synopsis.riskFactors)) {
      throw new Error('Invalid array structure');
    }
  }

  private async getCachedSynopsis(userId: string, date: string) {
    try {
      const cached = await db
        .select()
        .from(aiSynopsisCache)
        .where(and(
          eq(aiSynopsisCache.userId, userId),
          eq(aiSynopsisCache.date, date)
        ))
        .limit(1);

      return cached[0] || null;
    } catch (error) {
      console.error('Error fetching cached synopsis:', error);
      return null;
    }
  }

  private async cacheSynopsis(userId: string, date: string, synopsis: SynopsisResponse, ttlMs?: number): Promise<void> {
    try {
      const expiresAt = new Date();
      const ttl = ttlMs || (2 * 60 * 60 * 1000); // Default 2 hours
      expiresAt.setTime(expiresAt.getTime() + ttl);

      await db
        .insert(aiSynopsisCache)
        .values({
          userId,
          date,
          synopsisData: synopsis,
          researchQualityScore: synopsis.qualityScore.toString(),
          expiresAt
        })
        .onConflictDoUpdate({
          target: [aiSynopsisCache.userId, aiSynopsisCache.date],
          set: {
            synopsisData: synopsis,
            researchQualityScore: synopsis.qualityScore.toString(),
            generatedAt: new Date(),
            expiresAt
          }
        });

      console.log(`💾 Synopsis cached with TTL: ${Math.round(ttl / (60 * 1000))} minutes`);
    } catch (error) {
      console.error('Error caching synopsis:', error);
      // Don't throw - caching errors shouldn't fail the request
    }
  }

  private async getUserPreferences(userId: string): Promise<SynopsisPreferences> {
    try {
      const preferences = await db
        .select()
        .from(synopsisPreferences)
        .where(eq(synopsisPreferences.userId, userId))
        .limit(1);

      if (preferences[0]) {
        return preferences[0];
      }

      // Create default preferences
      const defaultPrefs = {
        userId,
        includeEarnings: true,
        includeEconomicEvents: true,
        includeFedSpeakers: true,
        riskTolerance: 'medium' as const,
        preferredMarkets: ['US', 'EU'],
        autoRefresh: true,
        refreshInterval: 120
      };

      await db.insert(synopsisPreferences).values(defaultPrefs);
      return { ...defaultPrefs, id: crypto.randomUUID() };
    } catch (error) {
      console.error('Error fetching user preferences:', error);
      // Return defaults if DB error
      return {
        id: crypto.randomUUID(),
        userId,
        includeEarnings: true,
        includeEconomicEvents: true,
        includeFedSpeakers: true,
        riskTolerance: 'medium',
        preferredMarkets: ['US', 'EU'],
        autoRefresh: true,
        refreshInterval: 120
      };
    }
  }

  async updateUserPreferences(userId: string, preferences: Partial<SynopsisPreferences>): Promise<SynopsisPreferences> {
    try {
      // Remove fields that shouldn't be updated
      const { id, userId: _, ...updateData } = preferences as any;
      
      await db
        .update(synopsisPreferences)
        .set(updateData)
        .where(eq(synopsisPreferences.userId, userId));

      return this.getUserPreferences(userId);
    } catch (error) {
      console.error('Error updating user preferences:', error);
      throw new Error('Failed to update preferences');
    }
  }

  private isCacheValid(cached: any): boolean {
    if (!cached.expiresAt) return false;
    return new Date() < new Date(cached.expiresAt);
  }

  private getToday(): string {
    return new Date().toISOString().split('T')[0];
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

export const aiResearchService = new AIResearchService();