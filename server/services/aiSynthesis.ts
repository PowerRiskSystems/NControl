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

    const prompt = this.buildPrompt(aggregatedData, userPreferences, userTradingHistory);
    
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

      return this.parseResponse(response);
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
    "upcomingEvents": ["event1", "event2"]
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
    
    const events = economic.slice(0, 5).map((event, index) => 
      `${index + 1}. ${event.event} (${event.country}, ${event.impact} impact) - ${event.date}`
    ).join('\n');
    
    return `ECONOMIC CALENDAR (${economic.length} events):
${events}`;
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

  async generateFallbackSynopsis(data: AggregatedData): Promise<SynopsisResponse> {
    // Create a basic synopsis when AI is unavailable
    const sentiment = this.determineFallbackSentiment(data);
    
    return {
      marketEnvironment: {
        sentiment,
        description: "Market analysis based on aggregated data without AI synthesis.",
        keyFactors: ["Limited analysis available", "Check back later for full AI insights"]
      },
      economicEvents: {
        impact: data.economic.length > 0 ? 'medium' : 'low',
        description: `${data.economic.length} economic events identified for analysis.`,
        upcomingEvents: data.economic.slice(0, 3).map(e => e.event)
      },
      earnings: {
        impact: data.earnings.length > 0 ? 'medium' : 'low',
        description: `${data.earnings.length} earnings reports identified.`,
        keyCompanies: data.earnings.slice(0, 3).map(e => e.symbol)
      },
      tradingRecommendations: {
        shortTerm: ["Monitor key economic data releases", "Watch for earnings surprises"],
        riskFactors: ["AI analysis unavailable", "Limited data synthesis"],
        opportunities: ["Manual analysis required", "Check individual data sources"]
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