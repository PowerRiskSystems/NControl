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
  // For weekly synopsis - includes all economic events regardless of country
  allEconomicEvents?: EconomicEvent[];
}

export class DataAggregator {
  constructor(private apiManager: APIManager) {}

  // No fallback data - return empty data when APIs fail
  private getFallbackData(): { news: NewsItem[]; economic: EconomicEvent[]; earnings: EarningsEvent[]; sentiment: SentimentData[] } {
    return {
      news: [],
      economic: [],
      earnings: [],
      sentiment: []
    };
  }

  async aggregateMarketData(): Promise<AggregatedData> {
    try {
      // Use weekly date range for comprehensive economic calendar coverage
      const weeklyRange = this.apiManager.getWeeklyDateRange();
      const rawData = await this.apiManager.collectAllData(weeklyRange);
      
      const news = this.processNews(rawData.news);
      const economic = this.processEconomicEvents(rawData.economic);
      const allEconomicEvents = this.processAllEconomicEvents(rawData.economic);
      const earnings = this.processEarnings(rawData.earnings);
      const sentiment = this.processSentiment(rawData.sentiment);
      const metadata = this.generateMetadata(rawData);

      console.log(`Processed data counts: news=${news.length}, economic=${economic.length}, allEconomic=${allEconomicEvents.length}, earnings=${earnings.length}, sentiment=${sentiment.length}`);
      
      return {
        news,
        economic,
        earnings,
        sentiment,
        allEconomicEvents,
        metadata: {
          ...metadata,
          dataFreshness: news.length > 0 || economic.length > 0 || allEconomicEvents.length > 0 || earnings.length > 0 ? 'real-time' : 'sparse'
        }
      };
    } catch (error) {
      console.warn('API aggregation failed, returning empty data:', error);
      
      return {
        news: [],
        economic: [],
        earnings: [],
        sentiment: [],
        allEconomicEvents: [],
        metadata: {
          totalSources: 0,
          successfulSources: 0,
          qualityScore: 0,
          dataFreshness: 'failed',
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

    console.log(`Processing ${economicData.length} economic data sources`);

    // Sort by priority: trading economics first, then others
    const sortedData = economicData.sort((a, b) => {
      if (a.source === 'tradingeconomics') return -1;
      if (b.source === 'tradingeconomics') return 1;
      return 0;
    });

    for (const result of sortedData) {
      console.log(`Source: ${result.source}, Success: ${result.success}, Data length: ${Array.isArray(result.data) ? result.data.length : 'not array'}`);
      
      if (!result.success || !result.data) continue;

      let events: any[] = [];
      
      if (result.source === 'tradingeconomics') {
        events = result.data || [];
        console.log(`Trading Economics events: ${events.length}`);
        if (events.length > 0) {
          console.log('First event:', JSON.stringify(events[0], null, 2));
        }
      } else if (result.source === 'finnhub') {
        events = result.data.earningsCalendar || [];
      } else if (result.source === 'fmp') {
        events = result.data || [];
      } else {
        events = result.data || [];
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

        // Filter to US events for daily synopsis
        if (economicEvent.event && economicEvent.date && this.isUSEvent(economicEvent)) {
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

  private processAllEconomicEvents(economicData: APICallResult[]): EconomicEvent[] {
    const processedEvents: EconomicEvent[] = [];
    const seenEvents = new Set<string>();

    console.log(`Processing all economic events from ${economicData.length} sources`);

    // Sort by priority: trading economics first, then others
    const sortedData = economicData.sort((a, b) => {
      if (a.source === 'tradingeconomics') return -1;
      if (b.source === 'tradingeconomics') return 1;
      return 0;
    });

    for (const result of sortedData) {
      console.log(`All Events - Source: ${result.source}, Success: ${result.success}, Data length: ${Array.isArray(result.data) ? result.data.length : 'not array'}`);
      
      if (!result.success || !result.data) continue;

      let events: any[] = [];
      
      if (result.source === 'tradingeconomics') {
        events = result.data || [];
        console.log(`All Trading Economics events: ${events.length}`);
      } else if (result.source === 'finnhub') {
        events = result.data.earningsCalendar || [];
      } else if (result.source === 'fmp') {
        events = result.data || [];
      } else {
        events = result.data || [];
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

        // Include all events with valid data (no country filtering)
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
      .slice(0, 50); // Larger limit for comprehensive weekly view
  }

  private processEarnings(earningsData: APICallResult[]): EarningsEvent[] {
    const processedEarnings: EarningsEvent[] = [];
    const today = new Date();
    const oneWeekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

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

        // Only include earnings within the next week and valid data
        if (earningsEvent.symbol && earningsEvent.reportDate && this.isUpcomingEarning(earningsEvent.reportDate, today, oneWeekFromNow)) {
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

  private isUSEvent(event: EconomicEvent): boolean {
    // Filter to only US events with more flexible matching
    const country = event.country.toLowerCase();
    const eventName = event.event.toLowerCase();
    
    // Direct country matches
    if (country === 'us' || country === 'usa' || country === 'united states') {
      return true;
    }
    
    // US-specific economic indicators regardless of country field
    const usKeywords = [
      'fed', 'federal', 'fomc', 'nonfarm', 'payroll', 'unemployment rate',
      'cpi', 'ppi', 'pce', 'retail sales', 'jobless claims', 'gdp',
      'consumer confidence', 'housing starts', 'existing home sales',
      'new home sales', 'durable goods', 'industrial production',
      'manufacturing pmi', 'services pmi', 'ism', 'philadelphia fed'
    ];
    
    // Major central bank events that affect US markets
    const globalKeywords = [
      'ecb', 'lagarde', 'powell', 'yellen', 'draghi'
    ];
    
    return usKeywords.some(keyword => eventName.includes(keyword)) ||
           globalKeywords.some(keyword => eventName.includes(keyword)) ||
           // If no country specified, assume US for major indicators
           (!country || country === '');
  }

  private isUpcomingEarning(reportDate: string, today: Date, maxDate: Date): boolean {
    try {
      const earningDate = new Date(reportDate);
      // Only include earnings that are today or in the future, within the next week
      return earningDate >= today && earningDate <= maxDate;
    } catch (error) {
      console.warn('Invalid earnings date:', reportDate);
      return false;
    }
  }
}

export const dataAggregator = new DataAggregator(apiManager);
export { apiManager };