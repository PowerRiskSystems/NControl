import OpenAI from 'openai';
import type { AggregatedData } from './dataAggregator';
import type { Trade, AiSynopsisPreferences } from '@shared/schema';

interface SynopsisResponse {
  marketEnvironment: {
    sentiment: 'bullish' | 'bearish' | 'neutral';
    description: string;
    keyFactors: string[];
  };
  economicEvents: {
    impact: 'high' | 'medium' | 'low';
    description: string;
    upcomingEvents: string[];
    detailedEvents: Array<{
      event: string;
      date: string;
      time?: string;
      impact: 'high' | 'medium' | 'low';
      country: string;
      forecast?: string;
      previous?: string;
      scenarios?: {
        beat: {
          threshold: string;
          marketImpact: string;
          tradingActions: string[];
        };
        miss: {
          threshold: string;
          marketImpact: string;
          tradingActions: string[];
        };
      };
    }>;
  };
  earnings: {
    impact: 'high' | 'medium' | 'low';
    description: string;
    keyCompanies: string[];
  };
  tradingRecommendations: {
    shortTerm: string[];
    riskFactors: string[];
    opportunities: string[];
  };
  personalizedInsights?: {
    strategyAlignment: string;
    riskAssessment: string;
    actionItems: string[];
  };
}

interface WeeklySynopsisResponse {
  marketEnvironment: {
    sentiment: 'bullish' | 'bearish' | 'neutral';
    description: string;
    keyFactors: string[];
    marketRegime: 'good_news_is_bad_news' | 'risk_on' | 'risk_off' | 'neutral';
    regimeDescription: string;
  };
  economicEvents: Array<{
    event: string;
    date: string;
    time?: string;
    impact: 'high' | 'medium' | 'low';
    country: string;
    currency: string;
    forecast?: string;
    previous?: string;
    scenarios: {
      beat: {
        threshold: string;
        probability: string;
        marketImpact: string;
        tradingActions: string[];
      };
      inline: {
        threshold: string;
        probability: string;
        marketImpact: string;
        tradingActions: string[];
      };
      miss: {
        threshold: string;
        probability: string;
        marketImpact: string;
        tradingActions: string[];
      };
    };
  }>;
  earnings: Array<{
    symbol: string;
    company: string;
    reportDate: string;
    fiscalPeriod: string;
    expectations: {
      eps?: {
        estimate: number;
        growth: string;
      };
      revenue?: {
        estimate: string;
        growth: string;
      };
    };
    scenarios: {
      beat: {
        description: string;
        marketImpact: string;
        sectorImpact: string;
      };
      inline: {
        description: string;
        marketImpact: string;
        sectorImpact: string;
      };
      miss: {
        description: string;
        marketImpact: string;
        sectorImpact: string;
      };
    };
  }>;
  tradingRecommendations: {
    weeklyFocus: string[];
    keyLevels: string[];
    riskFactors: string[];
    opportunities: string[];
    hedgingStrategies: string[];
  };
  personalizedInsights?: {
    strategyAlignment: string;
    riskAssessment: string;
    weeklyActionPlan: string[];
    positionSizing: string;
  };
}

export class AISynthesisService {
  private openai: OpenAI | null = null;

  constructor() {
    // Don't initialize OpenAI in constructor - do it lazily when needed
  }

  private getOpenAIClient(): OpenAI {
    if (!this.openai) {
      const apiKey = process.env.OPENAI_API_KEY;
      console.log('OpenAI lazy initialization:', { 
        hasKey: !!apiKey, 
        keyLength: apiKey ? apiKey.length : 0,
        allEnvKeys: Object.keys(process.env).filter(k => k.includes('OPENAI'))
      });
      
      if (!apiKey) {
        throw new Error(`OpenAI API key not configured. Available env keys: ${Object.keys(process.env).filter(k => k.includes('OPENAI')).join(', ')}`);
      }
      
      this.openai = new OpenAI({
        apiKey: apiKey
      });
      console.log('OpenAI client initialized successfully');
    }
    return this.openai;
  }

  async generateSynopsis(
    aggregatedData: AggregatedData,
    userPreferences?: AiSynopsisPreferences,
    userTradingHistory?: Trade[]
  ): Promise<SynopsisResponse> {
    const openai = this.getOpenAIClient();

    console.log(`[AI SYNTHESIS] Received aggregated data with ${aggregatedData.economic.length} economic events:`, 
      aggregatedData.economic.map(e => ({ event: e.event, country: e.country, forecast: e.forecast, previous: e.previous })));

    const prompt = this.buildPrompt(aggregatedData, userPreferences, userTradingHistory);
    
    console.log(`[AI SYNTHESIS] Generated prompt economic section:`, 
      prompt.includes('Balance of Trade') ? 'Contains Balance of Trade' : 'Missing Balance of Trade',
      prompt.includes('3-Month Bill') ? 'Contains 3-Month Bill' : 'Missing 3-Month Bill');
    
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: this.getSystemPrompt()
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 1200,
        temperature: 0.3,
        response_format: { type: "json_object" }
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response from OpenAI');
      }

      console.log(`[AI SYNTHESIS] OpenAI response contains detailedEvents:`, 
        response.includes('detailedEvents') ? 'YES' : 'NO',
        response.includes('Balance of Trade') ? 'Contains Balance of Trade' : 'Missing Balance of Trade');

      const parsedResponse = this.parseResponse(response);
      console.log(`[AI SYNTHESIS] Parsed response detailedEvents count:`, parsedResponse.economicEvents.detailedEvents?.length || 0);
      
      return parsedResponse;
    } catch (error) {
      console.error('AI synthesis failed:', error);
      throw new Error(`AI synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getSystemPrompt(): string {
    return `You are a professional trading analyst creating daily market synopsis reports. Your goal is to provide actionable trading insights based on current market data.

Response Format Requirements:
- Return ONLY valid JSON
- Use the exact structure provided in the user prompt
- Keep descriptions concise but informative (2-3 sentences max per field)
- Provide specific, actionable recommendations
- Assess market sentiment based on news and data patterns
- Consider economic impact levels realistically

Economic Events Analysis:
- MANDATORY: Include ALL economic events provided in the data (aim for 8-10 events)
- ALWAYS populate the detailedEvents array with the EXACT events from the economic calendar
- NEVER generate mock events like "Consumer Price Index" - use the real event names provided
- Use the real forecast/previous values from Trading Economics data
- Provide detailed beat/miss scenarios for high-impact events with specific thresholds
- For medium/low impact events, still include basic scenarios when possible
- Consider Fed policy implications and market positioning
- Assess cross-asset impacts (bonds, dollar, sectors)
- CRITICAL: detailedEvents must contain the actual events listed in the economic calendar section

Trading Analysis Guidelines:
- Focus on short-term (1-5 day) and medium-term (1-4 week) opportunities
- Identify both bullish and bearish scenarios
- Highlight key risk factors that could disrupt plans
- Provide specific sector or asset class recommendations when relevant
- Consider volatility and market uncertainty in recommendations

Sentiment Analysis:
- "bullish": Predominantly positive news, strong economic data, positive earnings
- "bearish": Negative news, weak economic data, disappointing earnings
- "neutral": Mixed signals, uncertain outlook, conflicting data`;
  }

  private getWeeklySystemPrompt(): string {
    return `You are a professional trading analyst creating comprehensive weekly market outlook reports. Your expertise includes scenario analysis, regime detection, and detailed beat/miss impact assessment.

CORE RESPONSIBILITIES:
- Analyze weekly economic calendar with detailed beat/miss scenarios
- Assess earnings expectations with sector-wide impact analysis
- Detect market regime shifts and "good news is bad news" dynamics
- Provide actionable trading strategies with specific entry/exit criteria

RESPONSE FORMAT REQUIREMENTS:
- Return ONLY valid JSON matching the exact structure provided
- Be specific with numbers, percentages, and thresholds
- Include probability estimates for scenarios (realistic ranges)
- Provide concrete trading actions for each scenario

SCENARIO ANALYSIS GUIDELINES:
- Economic Events: Define clear numerical thresholds for beat/inline/miss
- Consider Fed policy implications and bond/dollar reactions
- Assess sector rotation potential based on data
- Factor in current market positioning and sentiment

MARKET REGIME DETECTION:
- "good_news_is_bad_news": Strong data = hawkish Fed = market negative
- "risk_on": Growth optimism drives risk assets higher
- "risk_off": Flight to quality, defensive positioning
- "neutral": Mixed signals, data-dependent market reactions

EARNINGS ANALYSIS:
- Include specific EPS/revenue estimates where available
- Consider guidance implications and management commentary
- Assess sector-wide contagion effects
- Factor in current valuations and positioning

PROBABILITY GUIDELINES:
- Beat: 25-35% (unless strong leading indicators suggest otherwise)
- Inline: 35-50% (most common outcome)
- Miss: 25-35% (adjust based on consensus dispersion)`;
  }

  private buildPrompt(
    data: AggregatedData,
    preferences?: AiSynopsisPreferences,
    tradingHistory?: Trade[]
  ): string {
    const newsSection = this.formatNewsData(data.news);
    const economicSection = this.formatEconomicData(data.economic);
    const earningsSection = this.formatEarningsData(data.earnings);
    const sentimentSection = this.formatSentimentData(data.sentiment);
    const personalizationSection = this.formatPersonalizationData(preferences, tradingHistory);

    return `Please analyze the following market data and provide a comprehensive trading synopsis in JSON format.

Required JSON Structure:
{
  "marketEnvironment": {
    "sentiment": "bullish|bearish|neutral",
    "description": "2-3 sentence overview of current market conditions",
    "keyFactors": ["factor1", "factor2", "factor3"]
  },
  "economicEvents": {
    "impact": "high|medium|low",
    "description": "Analysis of economic calendar impact",
    "upcomingEvents": ["event1", "event2"],
    "detailedEvents": [
      {
        "event": "Event Name",
        "date": "YYYY-MM-DD",
        "time": "HH:MM",
        "impact": "high|medium|low",
        "country": "Country",
        "forecast": "Expected value",
        "previous": "Previous value",
        "scenarios": {
          "beat": {
            "threshold": "Above X%",
            "marketImpact": "Detailed reaction description",
            "tradingActions": ["action1", "action2"]
          },
          "miss": {
            "threshold": "Below X%",
            "marketImpact": "Detailed reaction description", 
            "tradingActions": ["action1", "action2"]
          }
        }
      }
    ]
  },
  "earnings": {
    "impact": "high|medium|low", 
    "description": "Earnings season impact analysis",
    "keyCompanies": ["AAPL", "MSFT"]
  },
  "tradingRecommendations": {
    "shortTerm": ["recommendation1", "recommendation2"],
    "riskFactors": ["risk1", "risk2"],
    "opportunities": ["opportunity1", "opportunity2"]
  }${personalizationSection ? ',\n  "personalizedInsights": {\n    "strategyAlignment": "How current market aligns with user\'s trading style",\n    "riskAssessment": "Risk assessment based on user\'s history",\n    "actionItems": ["action1", "action2"]\n  }' : ''}
}

Market Data Analysis:

${newsSection}

${economicSection}

${earningsSection}

${sentimentSection}

${personalizationSection}

Data Quality: ${data.metadata.qualityScore * 100}% (${data.metadata.successfulSources}/${data.metadata.totalSources} sources successful)

Please provide specific, actionable trading insights based on this data.`;
  }

  private formatNewsData(news: any[]): string {
    if (!news.length) return "NEWS: No news data available.";
    
    const topNews = news.slice(0, 5);
    const newsItems = topNews.map((item, index) => 
      `${index + 1}. ${item.title} (${item.sentiment}, ${item.impact} impact)`
    ).join('\n');
    
    return `NEWS ANALYSIS (${news.length} articles):
${newsItems}`;
  }

  private formatEconomicData(economic: any[]): string {
    if (!economic.length) return "ECONOMIC CALENDAR: No economic events scheduled.";
    
    // Include ALL economic events with full details for AI processing
    const allEvents = economic.slice(0, 10); // Increased limit
    const events = allEvents.map((event, index) => {
      const forecastText = event.forecast ? `, Forecast: ${event.forecast}` : '';
      const previousText = event.previous ? `, Previous: ${event.previous}` : '';
      const actualText = event.actual ? `, Actual: ${event.actual}` : '';
      const timeText = event.time ? ` at ${event.time}` : '';
      const currencyText = event.currency ? ` (${event.currency})` : '';
      
      return `${index + 1}. ${event.event} (${event.country}, ${event.impact.toUpperCase()} impact) - ${event.date}${timeText}${currencyText}${forecastText}${previousText}${actualText}`;
    }).join('\n');
    
    console.log(`[AI FORMAT] Formatting ${allEvents.length} economic events for AI processing:`, 
      allEvents.map(e => ({ event: e.event, country: e.country, impact: e.impact, forecast: e.forecast, previous: e.previous })));
    
    return `ECONOMIC CALENDAR (${economic.length} total events, showing top ${allEvents.length}):
${events}

CRITICAL: Use ALL the above economic events with their specific forecast/previous values to populate the detailedEvents array. Do NOT generate mock Consumer Price Index data - use the real events listed above: ${allEvents.map(e => e.event).join(', ')}.`;
  }

  private formatEarningsData(earnings: any[]): string {
    if (!earnings.length) return "EARNINGS: No earnings data available.";
    
    const earningsItems = earnings.slice(0, 5).map((earning, index) => 
      `${index + 1}. ${earning.symbol} (${earning.company}) - ${earning.reportDate}`
    ).join('\n');
    
    return `EARNINGS CALENDAR (${earnings.length} companies):
${earningsItems}`;
  }

  private formatSentimentData(sentiment: any[]): string {
    if (!sentiment.length) return "SENTIMENT: No sentiment data available.";
    
    const mainSentiment = sentiment[0];
    return `MARKET SENTIMENT:
Overall sentiment: ${mainSentiment.sentiment > 0 ? 'Positive' : mainSentiment.sentiment < 0 ? 'Negative' : 'Neutral'} (${mainSentiment.sentiment})
Positive: ${mainSentiment.positivePercent}%, Negative: ${mainSentiment.negativePercent}%, Neutral: ${mainSentiment.neutralPercent}%`;
  }

  private formatPersonalizationData(
    preferences?: AiSynopsisPreferences,
    tradingHistory?: Trade[]
  ): string {
    if (!preferences?.includePersonalization || !tradingHistory?.length) {
      return '';
    }

    const recentTrades = tradingHistory.slice(0, 10);
    const totalPnl = recentTrades.reduce((sum, trade) => sum + (parseFloat(trade.pnl || '0')), 0);
    const winRate = recentTrades.filter(trade => parseFloat(trade.pnl || '0') > 0).length / recentTrades.length;
    const commonStrategies = this.getTopStrategies(recentTrades);

    return `
USER TRADING PROFILE:
Risk Tolerance: ${preferences.riskTolerance}
Trading Style: ${preferences.tradingStyle || 'Not specified'}
Recent Performance: ${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)} (${recentTrades.length} trades, ${(winRate * 100).toFixed(1)}% win rate)
Common Strategies: ${commonStrategies.join(', ')}`;
  }

  private getTopStrategies(trades: Trade[]): string[] {
    const strategyCount: Record<string, number> = {};
    
    trades.forEach(trade => {
      if (trade.strategyTags) {
        trade.strategyTags.forEach(tag => {
          strategyCount[tag] = (strategyCount[tag] || 0) + 1;
        });
      }
    });

    return Object.entries(strategyCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([strategy]) => strategy);
  }

  private buildWeeklyPrompt(
    data: AggregatedData,
    weekRange: { from: string; to: string },
    preferences?: AiSynopsisPreferences,
    tradingHistory?: Trade[]
  ): string {
    const newsSection = this.formatNewsData(data.news);
    // Use allEconomicEvents for comprehensive weekly view
    const economicSection = this.formatWeeklyEconomicData(data.allEconomicEvents || data.economic);
    const earningsSection = this.formatWeeklyEarningsData(data.earnings);
    const sentimentSection = this.formatSentimentData(data.sentiment);
    const personalizationSection = this.formatPersonalizationData(preferences, tradingHistory);

    return `Analyze the following market data and provide a comprehensive weekly trading outlook for ${weekRange.from} to ${weekRange.to}.

REQUIRED JSON STRUCTURE:
{
  "marketEnvironment": {
    "sentiment": "bullish|bearish|neutral",
    "description": "3-4 sentence overview of weekly market conditions",
    "keyFactors": ["factor1", "factor2", "factor3"],
    "marketRegime": "good_news_is_bad_news|risk_on|risk_off|neutral",
    "regimeDescription": "Explanation of current market regime and dynamics"
  },
  "economicEvents": [
    {
      "event": "Event Name",
      "date": "YYYY-MM-DD",
      "time": "HH:MM ET",
      "impact": "high|medium|low",
      "country": "US",
      "currency": "USD", 
      "forecast": "Expected value",
      "previous": "Previous value",
      "scenarios": {
        "beat": {
          "threshold": "Specific threshold (e.g., >0.3%)",
          "probability": "XX%",
          "marketImpact": "Detailed market reaction description",
          "tradingActions": ["specific action 1", "specific action 2"]
        },
        "inline": {
          "threshold": "Range (e.g., 0.1-0.3%)",
          "probability": "XX%", 
          "marketImpact": "Expected neutral reaction",
          "tradingActions": ["maintenance action 1", "monitoring action 2"]
        },
        "miss": {
          "threshold": "Below threshold (e.g., <0.1%)",
          "probability": "XX%",
          "marketImpact": "Dovish implications description", 
          "tradingActions": ["defensive action 1", "opportunity action 2"]
        }
      }
    }
  ],
  "earnings": [
    {
      "symbol": "AAPL",
      "company": "Apple Inc",
      "reportDate": "YYYY-MM-DD",
      "fiscalPeriod": "Q3 2025",
      "expectations": {
        "eps": {"estimate": 1.23, "growth": "+5.2% YoY"},
        "revenue": {"estimate": "$85.2B", "growth": "+3.1% YoY"}
      },
      "scenarios": {
        "beat": {
          "description": "EPS >$1.30, Revenue >$87B",
          "marketImpact": "Likely 3-5% stock gain, tech sector lift",
          "sectorImpact": "Positive for consumer tech, supplier stocks"
        },
        "inline": {
          "description": "EPS $1.20-1.30, Revenue $83-87B", 
          "marketImpact": "Guidance-dependent reaction",
          "sectorImpact": "Limited sector spillover"
        },
        "miss": {
          "description": "EPS <$1.20, Revenue <$83B",
          "marketImpact": "5-8% stock decline, sector pressure", 
          "sectorImpact": "Negative for tech hardware, services"
        }
      }
    }
  ],
  "tradingRecommendations": {
    "weeklyFocus": ["Primary themes for the week"],
    "keyLevels": ["Important technical/fundamental levels"],
    "riskFactors": ["Key risks to monitor"],
    "opportunities": ["Specific trading opportunities"],
    "hedgingStrategies": ["Risk management approaches"]
  }${personalizationSection ? ',\n  "personalizedInsights": {\n    "strategyAlignment": "How weekly events align with user trading style",\n    "riskAssessment": "Week-specific risk assessment for user",\n    "weeklyActionPlan": ["action1", "action2", "action3"],\n    "positionSizing": "Recommended position sizing given weekly events"\n  }' : ''}
}

WEEKLY MARKET DATA ANALYSIS:

${newsSection}

${economicSection}

${earningsSection}

${sentimentSection}

${personalizationSection}

Data Quality: ${data.metadata.qualityScore * 100}% (${data.metadata.successfulSources}/${data.metadata.totalSources} sources successful)

ANALYSIS REQUIREMENTS:
1. Include ALL major economic events for the week (aim for 8+ events)
2. Provide specific numerical thresholds for beat/miss scenarios
3. Include probability estimates based on consensus dispersion and leading indicators
4. Detect market regime - especially "good news is bad news" dynamics where strong data = hawkish Fed = market decline
5. For earnings, include major mega-cap stocks (AAPL, MSFT, AMZN, TSLA, GOOGL, etc.) if reporting
6. Provide specific trading actions for each scenario, not generic advice
7. Consider sector rotation implications and cross-asset impacts (bonds, dollar, commodities)

Generate comprehensive weekly outlook with actionable trading insights.`;
  }

  private formatWeeklyEconomicData(economic: any[]): string {
    if (!economic.length) return "ECONOMIC CALENDAR: No economic events scheduled for the week.";
    
    // Group by impact and take more events for weekly analysis
    const highImpact = economic.filter(e => e.impact === 'high').slice(0, 5);
    const mediumImpact = economic.filter(e => e.impact === 'medium').slice(0, 4);
    const lowImpact = economic.filter(e => e.impact === 'low').slice(0, 3);
    
    const allEvents = [...highImpact, ...mediumImpact, ...lowImpact];
    
    const eventList = allEvents.map((event, index) => {
      const forecastText = event.forecast ? `, Forecast: ${event.forecast}` : '';
      const previousText = event.previous ? `, Previous: ${event.previous}` : '';
      const timeText = event.time ? ` at ${event.time}` : '';
      
      return `${index + 1}. ${event.event} (${event.country}, ${event.impact} impact) - ${event.date}${timeText}${forecastText}${previousText}`;
    }).join('\n');
    
    return `WEEKLY ECONOMIC CALENDAR (${allEvents.length} major events):
${eventList}

KEY FOCUS AREAS:
- High Impact: ${highImpact.length} events (Fed policy implications)
- Medium Impact: ${mediumImpact.length} events (sector-specific impacts)
- Low Impact: ${lowImpact.length} events (background monitoring)`;
  }

  private formatWeeklyEarningsData(earnings: any[]): string {
    if (!earnings.length) return "EARNINGS CALENDAR: No major earnings scheduled for the week.";
    
    // Focus on major companies and provide more detail
    const majorEarnings = earnings.slice(0, 12); // Increased for weekly scope
    
    const earningsList = majorEarnings.map((earning, index) => {
      const estimateText = earning.estimate ? `, EPS Est: $${earning.estimate}` : '';
      const periodText = earning.fiscalPeriod ? `, Period: ${earning.fiscalPeriod}` : '';
      
      return `${index + 1}. ${earning.symbol} (${earning.company || earning.symbol}) - ${earning.reportDate}${estimateText}${periodText}`;
    }).join('\n');
    
    return `WEEKLY EARNINGS CALENDAR (${majorEarnings.length} companies):
${earningsList}

SECTOR BREAKDOWN:
- Technology: ${majorEarnings.filter(e => ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA'].includes(e.symbol)).length} companies
- Financial: ${majorEarnings.filter(e => ['JPM', 'BAC', 'WFC', 'GS', 'MS'].includes(e.symbol)).length} companies  
- Healthcare: ${majorEarnings.filter(e => ['JNJ', 'PFE', 'UNH', 'ABT'].includes(e.symbol)).length} companies
- Other Sectors: ${majorEarnings.length - majorEarnings.filter(e => ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'JPM', 'BAC', 'WFC', 'GS', 'MS', 'JNJ', 'PFE', 'UNH', 'ABT'].includes(e.symbol)).length} companies`;
  }

  private parseWeeklyResponse(rawResponse: string): WeeklySynopsisResponse {
    try {
      // Try to fix incomplete JSON by adding missing closing braces
      let cleanedResponse = rawResponse.trim();
      
      // Count opening and closing braces to detect incomplete JSON
      const openBraces = (cleanedResponse.match(/\{/g) || []).length;
      const closeBraces = (cleanedResponse.match(/\}/g) || []).length;
      
      if (openBraces > closeBraces) {
        console.log('Detected incomplete JSON response, attempting to fix...');
        // Add missing closing braces
        cleanedResponse += '}'.repeat(openBraces - closeBraces);
      }
      
      const parsed = JSON.parse(cleanedResponse);
      
      // Validate and provide defaults for required fields
      if (!parsed.marketEnvironment) {
        parsed.marketEnvironment = {
          sentiment: 'neutral',
          description: 'Market analysis incomplete',
          keyFactors: ['Incomplete AI response'],
          marketRegime: 'neutral',
          regimeDescription: 'Analysis incomplete'
        };
      }
      
      if (!parsed.economicEvents) {
        parsed.economicEvents = [];
      }
      
      if (!parsed.earnings) {
        parsed.earnings = [];
      }
      
      if (!parsed.tradingRecommendations) {
        parsed.tradingRecommendations = {
          weeklyFocus: ['Analysis incomplete'],
          keyLevels: ['Analysis incomplete'],
          riskFactors: ['Incomplete AI response'],
          opportunities: ['Analysis incomplete'],
          hedgingStrategies: ['Analysis incomplete']
        };
      }

      // Validate market environment has regime info
      if (!parsed.marketEnvironment.marketRegime) {
        parsed.marketEnvironment.marketRegime = 'neutral';
        parsed.marketEnvironment.regimeDescription = 'Market regime not determined';
      }

      return parsed as WeeklySynopsisResponse;
    } catch (error) {
      console.error('Failed to parse weekly AI response:', rawResponse.substring(0, 500) + '...');
      throw new Error('Invalid weekly AI response format');
    }
  }

  private parseResponse(rawResponse: string): SynopsisResponse {
    try {
      const parsed = JSON.parse(rawResponse);
      
      // Validate required fields
      const required = ['marketEnvironment', 'economicEvents', 'earnings', 'tradingRecommendations'];
      for (const field of required) {
        if (!parsed[field]) {
          throw new Error(`Missing required field: ${field}`);
        }
      }

      return parsed as SynopsisResponse;
    } catch (error) {
      console.error('Failed to parse AI response:', rawResponse);
      throw new Error('Invalid AI response format');
    }
  }

  async generateWeeklySynopsis(
    aggregatedData: AggregatedData,
    weekRange: { from: string; to: string },
    userPreferences?: AiSynopsisPreferences,
    userTradingHistory?: Trade[]
  ): Promise<WeeklySynopsisResponse> {
    const openai = this.getOpenAIClient();

    const prompt = this.buildWeeklyPrompt(aggregatedData, weekRange, userPreferences, userTradingHistory);
    
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: this.getWeeklySystemPrompt()
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 2500,
        temperature: 0.3,
        response_format: { type: "json_object" }
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response from OpenAI');
      }

      return this.parseWeeklyResponse(response);
    } catch (error) {
      console.error('Weekly AI synthesis failed:', error);
      throw new Error(`Weekly AI synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async generateFallbackSynopsis(data: AggregatedData): Promise<SynopsisResponse> {
    // Return a minimal synopsis when AI is unavailable - no mock data
    const sentiment = this.determineFallbackSentiment(data);
    
    return {
      marketEnvironment: {
        sentiment,
        description: data.news.length > 0 ? "Market analysis unavailable - AI synthesis failed." : "No market data available.",
        keyFactors: data.news.length > 0 ? ["AI analysis unavailable"] : ["No data sources available"]
      },
      economicEvents: {
        impact: data.economic.length > 0 ? 'medium' : 'low',
        description: data.economic.length > 0 ? `${data.economic.length} economic events found but analysis unavailable.` : "No economic events available.",
        upcomingEvents: data.economic.slice(0, 3).map(e => e.event),
        detailedEvents: data.economic.slice(0, 8).map(event => ({
          event: event.event,
          date: event.date,
          time: event.time,
          impact: event.impact,
          country: event.country,
          forecast: event.forecast,
          previous: event.previous
          // No scenarios when AI is unavailable
        }))
      },
      earnings: {
        impact: data.earnings.length > 0 ? 'medium' : 'low',
        description: data.earnings.length > 0 ? `${data.earnings.length} earnings reports found but analysis unavailable.` : "No earnings data available.",
        keyCompanies: data.earnings.slice(0, 3).map(e => e.symbol)
      },
      tradingRecommendations: {
        shortTerm: data.economic.length > 0 ? ["Manual analysis of economic events required"] : ["No recommendations available"],
        riskFactors: ["AI analysis system unavailable"],
        opportunities: data.economic.length > 0 ? ["Review economic calendar manually"] : ["No opportunities identified"]
      }
    };
  }

  async generateWeeklyFallbackSynopsis(
    data: AggregatedData, 
    weekRange: { from: string; to: string }
  ): Promise<WeeklySynopsisResponse> {
    const sentiment = this.determineFallbackSentiment(data);
    
    // Return minimal economic events without scenarios when AI is unavailable
    // Use allEconomicEvents for comprehensive weekly view
    const economicEvents = (data.allEconomicEvents || data.economic).slice(0, 8).map(event => ({
      event: event.event,
      date: event.date,
      time: event.time,
      impact: event.impact,
      country: event.country,
      currency: event.currency,
      forecast: event.forecast,
      previous: event.previous,
      scenarios: {
        beat: {
          threshold: "N/A",
          probability: "N/A",
          marketImpact: "Analysis unavailable",
          tradingActions: ["Manual analysis required"]
        },
        inline: {
          threshold: "N/A",
          probability: "N/A",
          marketImpact: "Analysis unavailable",
          tradingActions: ["Manual analysis required"]
        },
        miss: {
          threshold: "N/A",
          probability: "N/A",
          marketImpact: "Analysis unavailable",
          tradingActions: ["Manual analysis required"]
        }
      }
    }));

    // Return minimal earnings without scenarios when AI is unavailable
    const earnings = data.earnings.slice(0, 10).map(earning => ({
      symbol: earning.symbol,
      company: earning.company || earning.symbol,
      reportDate: earning.reportDate,
      fiscalPeriod: earning.fiscalPeriod,
      expectations: {
        eps: earning.estimate ? {
          estimate: earning.estimate,
          growth: "N/A"
        } : undefined,
        revenue: {
          estimate: "N/A",
          growth: "N/A"
        }
      },
      scenarios: {
        beat: {
          description: "Analysis unavailable",
          marketImpact: "Manual analysis required",
          sectorImpact: "Manual analysis required"
        },
        inline: {
          description: "Analysis unavailable",
          marketImpact: "Manual analysis required",
          sectorImpact: "Manual analysis required"
        },
        miss: {
          description: "Analysis unavailable",
          marketImpact: "Manual analysis required",
          sectorImpact: "Manual analysis required"
        }
      }
    }));
    
    return {
      marketEnvironment: {
        sentiment,
        description: data.economic.length > 0 || data.earnings.length > 0 ? 
          `Weekly data available for ${weekRange.from} to ${weekRange.to} but AI analysis unavailable.` :
          `No market data available for ${weekRange.from} to ${weekRange.to}.`,
        keyFactors: data.economic.length > 0 || data.earnings.length > 0 ? 
          ["AI analysis system unavailable"] : 
          ["No data sources available"],
        marketRegime: 'neutral',
        regimeDescription: "Market regime assessment unavailable without AI analysis."
      },
      economicEvents,
      earnings,
      tradingRecommendations: {
        weeklyFocus: data.economic.length > 0 ? ["Review economic calendar manually"] : ["No focus areas available"],
        keyLevels: ["Technical analysis required"],
        riskFactors: ["AI analysis system unavailable"],
        opportunities: data.economic.length > 0 || data.earnings.length > 0 ? ["Manual analysis of available data"] : ["No opportunities identified"],
        hedgingStrategies: ["Consult financial advisor"]
      }
    };
  }

  private determineFallbackSentiment(data: AggregatedData): 'bullish' | 'bearish' | 'neutral' {
    if (data.sentiment.length > 0) {
      const avgSentiment = data.sentiment.reduce((sum, s) => sum + s.sentiment, 0) / data.sentiment.length;
      if (avgSentiment > 0.1) return 'bullish';
      if (avgSentiment < -0.1) return 'bearish';
    }
    
    // Analyze news sentiment as fallback
    const newssentiment = data.news.filter(n => n.sentiment);
    if (newssentiment.length > 0) {
      const positiveCount = newssentiment.filter(n => n.sentiment === 'positive').length;
      const negativeCount = newssentiment.filter(n => n.sentiment === 'negative').length;
      
      if (positiveCount > negativeCount * 1.5) return 'bullish';
      if (negativeCount > positiveCount * 1.5) return 'bearish';
    }
    
    return 'neutral';
  }
}

export const aiSynthesis = new AISynthesisService();