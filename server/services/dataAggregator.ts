import { APIManager, apiManager } from './apiManager';
import type { APICallResult } from './apiManager';
import crypto from 'crypto';

interface NewsItem {
  title: string;
  description: string;
  source: string;
  publishedAt: string;
  url: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
  impact?: 'high' | 'medium' | 'low';
}

interface EconomicEvent {
  event: string;
  country: string;
  date: string;
  time?: string;
  impact: 'high' | 'medium' | 'low';
  forecast?: string;
  previous?: string;
  actual?: string;
  currency: string;
}

interface EarningsEvent {
  symbol: string;
  company: string;
  reportDate: string;
  fiscalPeriod: string;
  estimate?: number;
  actual?: number;
  surprise?: number;
}

interface SentimentData {
  symbol: string;
  sentiment: number; // -1 to 1 scale
  positivePercent: number;
  negativePercent: number;
  neutralPercent: number;
}

export interface AggregatedData {
  news: NewsItem[];
  economic: EconomicEvent[];
  earnings: EarningsEvent[];
  sentiment: SentimentData[];
  metadata: {
    totalSources: number;
    successfulSources: number;
    qualityScore: number;
    dataFreshness: string;
    lastUpdated: string;
  };
}

export class DataAggregator {
  constructor(private apiManager: APIManager) {}

  // Fallback data for when APIs fail
  private getFallbackData(): { news: NewsItem[]; economic: EconomicEvent[]; earnings: EarningsEvent[]; sentiment: SentimentData[] } {
    return {
      news: [
        {
          title: "Market Opens Mixed as Investors Await Economic Data",
          description: "Major indices show mixed performance in early trading as investors focus on upcoming economic indicators.",
          source: "Market Analysis",
          publishedAt: new Date().toISOString(),
          url: "#",
          sentiment: "neutral",
          impact: "medium"
        },
        {
          title: "Tech Stocks Show Resilience Amid Market Volatility",
          description: "Technology sector continues to demonstrate strength despite broader market uncertainties.",
          source: "Market Analysis",
          publishedAt: new Date(Date.now() - 3600000).toISOString(),
          url: "#",
          sentiment: "positive",
          impact: "medium"
        }
      ],
      economic: [
        {
          event: "Consumer Price Index",
          country: "US",
          date: new Date().toISOString().split('T')[0],
          impact: "high",
          currency: "USD"
        }
      ],
      earnings: [],
      sentiment: [
        {
          symbol: "SPY",
          sentiment: 0.15,
          positivePercent: 55,
          negativePercent: 30,
          neutralPercent: 15
        }
      ]
    };
  }

  async aggregateMarketData(): Promise<AggregatedData> {
    try {
      // Use weekly date range for comprehensive economic calendar coverage
      const weeklyRange = this.apiManager.getWeeklyDateRange();
      const rawData = await this.apiManager.collectAllData(weeklyRange);
      
      const news = this.processNews(rawData.news);
      const economic = this.processEconomicEvents(rawData.economic);
      const earnings = this.processEarnings(rawData.earnings);
      const sentiment = this.processSentiment(rawData.sentiment);
      const metadata = this.generateMetadata(rawData);

      // If we got very little data, supplement with fallback
      const fallbackData = this.getFallbackData();
      
      return {
        news: news.length > 0 ? news : fallbackData.news,
        economic: economic.length > 0 ? economic : fallbackData.economic,
        earnings: earnings.length > 0 ? earnings : fallbackData.earnings,
        sentiment: sentiment.length > 0 ? sentiment : fallbackData.sentiment,
        metadata: {
          ...metadata,
          dataFreshness: news.length > 0 ? 'real-time' : 'fallback'
        }
      };
    } catch (error) {
      console.warn('API aggregation failed, using fallback data:', error);
      const fallbackData = this.getFallbackData();
      
      return {
        ...fallbackData,
        metadata: {
          totalSources: 0,
          successfulSources: 0,
          qualityScore: 0.3,
          dataFreshness: 'fallback',
          lastUpdated: new Date().toISOString()
        }
      };
    }
  }

  private processNews(newsData: APICallResult[]): NewsItem[] {
    const processedNews: NewsItem[] = [];
    const seenTitles = new Set<string>();

    for (const result of newsData) {
      if (!result.success || !result.data) continue;

      let articles: any[] = [];
      
      // Handle different API response formats
      if (result.source === 'marketaux') {
        articles = result.data.data || [];
      } else if (result.source === 'finnhub') {
        articles = result.data || [];
      } else if (result.source === 'newsapi') {
        articles = result.data.articles || [];
      }

      for (const article of articles) {
        const title = this.extractTitle(article, result.source);
        const titleHash = this.generateHash(title);
        
        // Skip duplicates
        if (seenTitles.has(titleHash)) continue;
        seenTitles.add(titleHash);

        const newsItem: NewsItem = {
          title,
          description: this.extractDescription(article, result.source),
          source: this.extractSource(article, result.source),
          publishedAt: this.extractPublishedAt(article, result.source),
          url: this.extractUrl(article, result.source),
          sentiment: this.detectSentiment(title),
          impact: this.assessImpact(title)
        };

        if (newsItem.title && newsItem.publishedAt) {
          processedNews.push(newsItem);
        }
      }
    }

    // Sort by publication date (newest first) and limit to top 15
    return processedNews
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 15);
  }

  private processEconomicEvents(economicData: APICallResult[]): EconomicEvent[] {
    const processedEvents: EconomicEvent[] = [];
    const seenEvents = new Set<string>();

    for (const result of economicData) {
      if (!result.success || !result.data) continue;

      let events: any[] = [];
      
      if (result.source === 'tradingeconomics') {
        events = result.data || [];
      } else if (result.source === 'finnhub') {
        events = result.data.earningsCalendar || [];
      }

      for (const event of events) {
        const eventKey = this.generateEventKey(event, result.source);
        
        if (seenEvents.has(eventKey)) continue;
        seenEvents.add(eventKey);

        const economicEvent: EconomicEvent = {
          event: this.extractEventName(event, result.source),
          country: this.extractCountry(event, result.source),
          date: this.extractEventDate(event, result.source),
          time: this.extractEventTime(event, result.source),
          impact: this.extractImpact(event, result.source),
          forecast: this.extractForecast(event, result.source),
          previous: this.extractPrevious(event, result.source),
          actual: this.extractActual(event, result.source),
          currency: this.extractCurrency(event, result.source)
        };

        if (economicEvent.event && economicEvent.date) {
          processedEvents.push(economicEvent);
        }
      }
    }

    return processedEvents
      .sort((a, b) => {
        const impactOrder = { high: 3, medium: 2, low: 1 };
        // First sort by impact, then by date (upcoming events first)
        const impactDiff = impactOrder[b.impact] - impactOrder[a.impact];
        if (impactDiff !== 0) return impactDiff;
        
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      })
      .slice(0, 25); // Increased limit for weekly scope
  }

  private processEarnings(earningsData: APICallResult[]): EarningsEvent[] {
    const processedEarnings: EarningsEvent[] = [];

    for (const result of earningsData) {
      if (!result.success || !result.data) continue;

      let earnings: any[] = [];
      
      if (result.source === 'apiNinjas') {
        earnings = result.data || [];
      } else if (result.source === 'finnhub') {
        earnings = result.data.earningsCalendar || [];
      }

      for (const earning of earnings) {
        let earningsEvent: EarningsEvent;
        
        if (result.source === 'finnhub') {
          // Handle Finnhub earnings calendar format
          const estimate = earning.epsEstimate ? parseFloat(earning.epsEstimate) : undefined;
          const actual = earning.epsActual ? parseFloat(earning.epsActual) : undefined;
          const surprise = (estimate !== undefined && actual !== undefined) ? 
            parseFloat((actual - estimate).toFixed(4)) : undefined;
          
          earningsEvent = {
            symbol: earning.symbol || '',
            company: earning.symbol || '', // Finnhub doesn't provide company name in earnings calendar
            reportDate: earning.date || '',
            fiscalPeriod: earning.quarter && earning.year ? `Q${earning.quarter} ${earning.year}` : '',
            estimate,
            actual,
            surprise
          };
        } else {
          // Handle other API formats (like apiNinjas)
          earningsEvent = {
            symbol: earning.ticker || earning.symbol || '',
            company: earning.company || earning.companyName || '',
            reportDate: earning.reportDate || earning.date || '',
            fiscalPeriod: earning.period || earning.fiscalPeriod || '',
            estimate: earning.estimate ? parseFloat(earning.estimate) : undefined,
            actual: earning.actual ? parseFloat(earning.actual) : undefined,
            surprise: earning.surprise ? parseFloat(earning.surprise) : undefined
          };
        }

        if (earningsEvent.symbol && earningsEvent.reportDate) {
          processedEarnings.push(earningsEvent);
        }
      }
    }

    return processedEarnings.slice(0, 10);
  }

  private processSentiment(sentimentData: APICallResult[]): SentimentData[] {
    const processedSentiment: SentimentData[] = [];

    for (const result of sentimentData) {
      if (!result.success || !result.data) continue;

      if (result.source === 'finnhub') {
        const data = result.data;
        const sentimentItem: SentimentData = {
          symbol: 'SPY',
          sentiment: data.sentiment || 0,
          positivePercent: data.positive || 0,
          negativePercent: data.negative || 0,
          neutralPercent: data.neutral || 0
        };
        processedSentiment.push(sentimentItem);
      }
    }

    return processedSentiment;
  }

  private generateMetadata(rawData: any): AggregatedData['metadata'] {
    const allResults = [...rawData.news, ...rawData.economic, ...rawData.earnings, ...rawData.sentiment];
    const successfulResults = allResults.filter(result => result.success);
    
    const qualityScore = successfulResults.length > 0 ? 
      (successfulResults.length / allResults.length) : 0;

    return {
      totalSources: allResults.length,
      successfulSources: successfulResults.length,
      qualityScore: Math.round(qualityScore * 100) / 100,
      dataFreshness: 'real-time',
      lastUpdated: new Date().toISOString()
    };
  }

  // Helper methods for extracting data from different API formats
  private extractTitle(article: any, source: string): string {
    switch (source) {
      case 'marketaux':
        return article.title || '';
      case 'finnhub':
        return article.headline || '';
      case 'newsapi':
        return article.title || '';
      default:
        return article.title || article.headline || '';
    }
  }

  private extractDescription(article: any, source: string): string {
    switch (source) {
      case 'marketaux':
        return article.description || article.snippet || '';
      case 'finnhub':
        return article.summary || '';
      case 'newsapi':
        return article.description || article.content || '';
      default:
        return article.description || article.summary || '';
    }
  }

  private extractSource(article: any, source: string): string {
    switch (source) {
      case 'marketaux':
        return article.source || 'MarketAux';
      case 'finnhub':
        return article.source || 'Finnhub';
      case 'newsapi':
        return article.source?.name || 'NewsAPI';
      default:
        return article.source || source;
    }
  }

  private extractPublishedAt(article: any, source: string): string {
    switch (source) {
      case 'marketaux':
        return article.published_at || article.publishedAt || '';
      case 'finnhub':
        return new Date(article.datetime * 1000).toISOString();
      case 'newsapi':
        return article.publishedAt || '';
      default:
        return article.publishedAt || article.published_at || new Date().toISOString();
    }
  }

  private extractUrl(article: any, source: string): string {
    return article.url || article.related || '';
  }

  private detectSentiment(title: string): 'positive' | 'negative' | 'neutral' {
    const positive = /\b(gains?|rises?|up|higher|positive|bull|rally|surge|boost|strong)\b/i;
    const negative = /\b(falls?|drops?|down|lower|negative|bear|crash|decline|weak)\b/i;
    
    if (positive.test(title)) return 'positive';
    if (negative.test(title)) return 'negative';
    return 'neutral';
  }

  private assessImpact(title: string): 'high' | 'medium' | 'low' {
    const high = /\b(fed|federal reserve|inflation|gdp|unemployment|earnings|major|breaking)\b/i;
    const medium = /\b(stocks?|market|trading|economic|financial)\b/i;
    
    if (high.test(title)) return 'high';
    if (medium.test(title)) return 'medium';
    return 'low';
  }

  private generateHash(text: string): string {
    return crypto.createHash('md5').update(text.toLowerCase().trim()).digest('hex');
  }

  private generateEventKey(event: any, source: string): string {
    const name = this.extractEventName(event, source);
    const date = this.extractEventDate(event, source);
    return this.generateHash(`${name}-${date}`);
  }

  private extractEventName(event: any, source: string): string {
    switch (source) {
      case 'tradingeconomics':
        return event.Event || event.event || '';
      case 'finnhub':
        return `${event.symbol} Earnings` || '';
      default:
        return event.event || event.name || '';
    }
  }

  private extractCountry(event: any, source: string): string {
    switch (source) {
      case 'tradingeconomics':
        return event.Country || event.country || '';
      case 'finnhub':
        return 'US';
      default:
        return event.country || 'US';
    }
  }

  private extractEventDate(event: any, source: string): string {
    switch (source) {
      case 'tradingeconomics':
        return event.Date || event.date || '';
      case 'finnhub':
        return event.date || '';
      default:
        return event.date || '';
    }
  }

  private extractEventTime(event: any, source: string): string | undefined {
    return event.time || event.Time || undefined;
  }

  private extractImpact(event: any, source: string): 'high' | 'medium' | 'low' {
    const impact = event.Impact || event.impact || event.importance;
    if (typeof impact === 'string') {
      if (impact.toLowerCase().includes('high') || impact === '3') return 'high';
      if (impact.toLowerCase().includes('medium') || impact === '2') return 'medium';
    }
    return 'low';
  }

  private extractForecast(event: any, source: string): string | undefined {
    return event.Forecast || event.forecast || event.estimate || undefined;
  }

  private extractPrevious(event: any, source: string): string | undefined {
    return event.Previous || event.previous || undefined;
  }

  private extractActual(event: any, source: string): string | undefined {
    return event.Actual || event.actual || undefined;
  }

  private extractCurrency(event: any, source: string): string {
    return event.Currency || event.currency || 'USD';
  }
}

export const dataAggregator = new DataAggregator(apiManager);
export { apiManager };