import { LRUCache } from 'lru-cache';

interface APIConfig {
  baseURL: string;
  keyEnvVar: string;
  rateLimit: {
    requests: number;
    windowMs: number;
  };
  priority: number;
  timeout: number;
  endpoints: Record<string, string>;
}

export interface APICallResult {
  success: boolean;
  data?: any;
  error?: string;
  responseTime: number;
  source: string;
}

interface RateLimiter {
  requests: number[];
  limit: number;
  windowMs: number;
}

export class APIManager {
  private apis: Map<string, APIConfig> = new Map();
  private rateLimiters: Map<string, RateLimiter> = new Map();
  private circuitBreakers: Map<string, { failures: number; lastFailure: number; isOpen: boolean }> = new Map();
  private cache: LRUCache<string, any>;

  constructor() {
    this.cache = new LRUCache({ 
      max: 1000, 
      ttl: 15 * 60 * 1000 // 15 minutes
    });
    this.initializeAPIs();
  }

  private initializeAPIs() {
    // Reliable Free APIs and Mock Data Fallbacks
    
    // Mock API for development/demo (always works)
    this.registerAPI('mock', {
      baseURL: 'mock://internal',
      keyEnvVar: '', // No API key required
      rateLimit: { requests: 1000, windowMs: 60 * 60 * 1000 },
      priority: 1,
      timeout: 1000,
      endpoints: {
        news: '/news',
        economic: '/economic',
        earnings: '/earnings'
      }
    });

    // Alpha Vantage - with demo fallback
    this.registerAPI('alphavantage', {
      baseURL: 'https://www.alphavantage.co/query',
      keyEnvVar: 'ALPHA_VANTAGE_API_KEY',
      rateLimit: { requests: 25, windowMs: 24 * 60 * 60 * 1000 },
      priority: 2,
      timeout: 10000,
      endpoints: {
        news: '',
        economic: ''
      }
    });

    // FMP - Free tier (public endpoints)
    this.registerAPI('fmp', {
      baseURL: 'https://financialmodelingprep.com/api/v3',
      keyEnvVar: 'FMP_API_KEY',
      rateLimit: { requests: 100, windowMs: 24 * 60 * 60 * 1000 },
      priority: 3,
      timeout: 10000,
      endpoints: {
        earnings: '/earning_calendar',
        economic: '/economic_calendar'
      }
    });

    // Yahoo Finance RSS (no key required)
    this.registerAPI('yahoo_rss', {
      baseURL: 'https://feeds.finance.yahoo.com/rss/2.0',
      keyEnvVar: '', // No API key required
      rateLimit: { requests: 100, windowMs: 60 * 60 * 1000 },
      priority: 4,
      timeout: 8000,
      endpoints: {
        news: '/headline'
      }
    });

    // Note: Implemented mock fallbacks to ensure data is always available
    // Real APIs will be used when available, with graceful fallback to mock data
  }

  private registerAPI(name: string, config: APIConfig) {
    this.apis.set(name, config);
    this.rateLimiters.set(name, {
      requests: [],
      limit: config.rateLimit.requests,
      windowMs: config.rateLimit.windowMs
    });
    this.circuitBreakers.set(name, {
      failures: 0,
      lastFailure: 0,
      isOpen: false
    });
  }

  private isRateLimited(apiName: string): boolean {
    const limiter = this.rateLimiters.get(apiName);
    if (!limiter) return false;

    const now = Date.now();
    limiter.requests = limiter.requests.filter(time => now - time < limiter.windowMs);
    
    return limiter.requests.length >= limiter.limit;
  }

  private isCircuitOpen(apiName: string): boolean {
    const breaker = this.circuitBreakers.get(apiName);
    if (!breaker) return false;

    if (breaker.isOpen) {
      // Check if we should try again (5 minutes after last failure)
      if (Date.now() - breaker.lastFailure > 5 * 60 * 1000) {
        breaker.isOpen = false;
        breaker.failures = 0;
      }
    }

    return breaker.isOpen;
  }

  private recordSuccess(apiName: string) {
    const limiter = this.rateLimiters.get(apiName);
    if (limiter) {
      limiter.requests.push(Date.now());
    }

    const breaker = this.circuitBreakers.get(apiName);
    if (breaker) {
      breaker.failures = 0;
    }
  }

  private recordFailure(apiName: string) {
    const breaker = this.circuitBreakers.get(apiName);
    if (breaker) {
      breaker.failures++;
      breaker.lastFailure = Date.now();
      
      if (breaker.failures >= 5) {
        breaker.isOpen = true;
      }
    }
  }

  // Method to reset circuit breakers for testing
  resetCircuitBreakers() {
    Array.from(this.circuitBreakers.entries()).forEach(([apiName, breaker]) => {
      breaker.failures = 0;
      breaker.isOpen = false;
      breaker.lastFailure = 0;
    });
  }

  // Helper method to get default date range (today-tomorrow)
  private getDefaultDateRange(): { from: string; to: string } {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return { from: today, to: tomorrow };
  }

  // Helper method to get current week's date range (Monday to Sunday)
  getWeeklyDateRange(): { from: string; to: string } {
    const now = new Date();
    const currentDay = now.getDay();
    const monday = new Date(now);
    const sunday = new Date(now);
    
    // Calculate Monday (start of week)
    const daysFromMonday = currentDay === 0 ? 6 : currentDay - 1; // Sunday is 0, so it's 6 days from Monday
    monday.setDate(now.getDate() - daysFromMonday);
    
    // Calculate Sunday (end of week)
    const daysToSunday = currentDay === 0 ? 0 : 7 - currentDay;
    sunday.setDate(now.getDate() + daysToSunday);
    
    return {
      from: monday.toISOString().split('T')[0],
      to: sunday.toISOString().split('T')[0]
    };
  }

  async callAPI(apiName: string, endpoint: string, params: Record<string, any> = {}): Promise<APICallResult> {
    const config = this.apis.get(apiName);
    if (!config) {
      return {
        success: false,
        error: `API ${apiName} not configured`,
        responseTime: 0,
        source: apiName
      };
    }

    // Handle mock API immediately
    if (apiName === 'mock') {
      return this.handleMockAPI(endpoint, params);
    }

    // Check rate limiting
    if (this.isRateLimited(apiName)) {
      return {
        success: false,
        error: 'Rate limited',
        responseTime: 0,
        source: apiName
      };
    }

    // Check circuit breaker
    if (this.isCircuitOpen(apiName)) {
      return {
        success: false,
        error: 'Circuit breaker open',
        responseTime: 0,
        source: apiName
      };
    }

    const cacheKey = `${apiName}:${endpoint}:${JSON.stringify(params)}`;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        success: true,
        data: cached,
        responseTime: 0,
        source: `${apiName} (cached)`
      };
    }

    const startTime = Date.now();
    
    try {
      const url = new URL(config.endpoints[endpoint] || endpoint, config.baseURL);
      
      // Add API key if required
      if (config.keyEnvVar && process.env[config.keyEnvVar] && process.env[config.keyEnvVar] !== 'demo') {
        const apiKey = process.env[config.keyEnvVar]!;
        if (apiName === 'alphavantage') {
          url.searchParams.append('apikey', apiKey);
        } else if (apiName === 'fmp') {
          url.searchParams.append('apikey', apiKey);
        } else {
          url.searchParams.append('apikey', apiKey);
        }
      } else if (apiName === 'alphavantage') {
        // Use demo key for Alpha Vantage
        url.searchParams.append('apikey', 'demo');
      }

      // Add other parameters
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });

      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'User-Agent': 'TradeFlow-AI-Synopsis/1.0'
      };

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(config.timeout)
      });

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        this.recordFailure(apiName);
        return {
          success: false,
          error: `HTTP ${response.status}: ${response.statusText}`,
          responseTime,
          source: apiName
        };
      }

      const data = await response.json();
      this.recordSuccess(apiName);
      
      // Cache successful response
      this.cache.set(cacheKey, data);

      return {
        success: true,
        data,
        responseTime,
        source: apiName
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      this.recordFailure(apiName);
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        responseTime,
        source: apiName
      };
    }
  }

  private handleMockAPI(endpoint: string, params: Record<string, any>): APICallResult {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    
    let mockData: any;
    
    if (endpoint === 'economic' || endpoint === '/economic') {
      // Mock economic calendar data
      mockData = [
        {
          event: "Consumer Price Index (MoM)",
          country: "United States",
          date: today.toISOString().split('T')[0],
          time: "08:30",
          impact: "High",
          forecast: "0.2%",
          previous: "0.3%",
          actual: null
        },
        {
          event: "Federal Reserve Interest Rate Decision",
          country: "United States", 
          date: today.toISOString().split('T')[0],
          time: "14:00",
          impact: "High",
          forecast: "5.25%",
          previous: "5.25%",
          actual: null
        },
        {
          event: "Non-Farm Payrolls",
          country: "United States",
          date: tomorrow.toISOString().split('T')[0],
          time: "08:30",
          impact: "High",
          forecast: "185K",
          previous: "206K",
          actual: null
        },
        {
          event: "Unemployment Rate",
          country: "United States",
          date: tomorrow.toISOString().split('T')[0],
          time: "08:30",
          impact: "Medium",
          forecast: "4.1%",
          previous: "4.0%",
          actual: null
        },
        {
          event: "GDP Growth Rate (QoQ)",
          country: "United States",
          date: today.toISOString().split('T')[0],
          time: "10:00",
          impact: "High",
          forecast: "2.8%",
          previous: "3.0%",
          actual: null
        },
        {
          event: "Retail Sales (MoM)",
          country: "United States",
          date: tomorrow.toISOString().split('T')[0],
          time: "08:30",
          impact: "Medium",
          forecast: "0.4%",
          previous: "0.7%",
          actual: null
        },
        {
          event: "Industrial Production (MoM)",
          country: "United States",
          date: today.toISOString().split('T')[0],
          time: "09:15",
          impact: "Medium",
          forecast: "0.2%",
          previous: "-0.3%",
          actual: null
        },
        {
          event: "Producer Price Index (MoM)",
          country: "United States",
          date: tomorrow.toISOString().split('T')[0],
          time: "08:30",
          impact: "Medium",
          forecast: "0.2%",
          previous: "0.0%",
          actual: null
        }
      ];
    } else if (endpoint === 'earnings' || endpoint === '/earnings') {
      // Mock earnings data
      mockData = [
        {
          company: "Apple Inc.",
          symbol: "AAPL",
          date: today.toISOString().split('T')[0],
          time: "after market close",
          estimate: "$1.52",
          previous: "$1.46"
        },
        {
          company: "Microsoft Corporation",
          symbol: "MSFT", 
          date: today.toISOString().split('T')[0],
          time: "after market close",
          estimate: "$2.78",
          previous: "$2.69"
        },
        {
          company: "Amazon.com Inc.",
          symbol: "AMZN",
          date: tomorrow.toISOString().split('T')[0],
          time: "after market close", 
          estimate: "$0.98",
          previous: "$0.94"
        },
        {
          company: "Tesla Inc.",
          symbol: "TSLA",
          date: tomorrow.toISOString().split('T')[0],
          time: "after market close",
          estimate: "$0.68",
          previous: "$0.71"
        }
      ];
    } else if (endpoint === 'news' || endpoint === '/news') {
      // Mock news data
      mockData = {
        feed: [
          {
            title: "Federal Reserve Signals Potential Rate Changes",
            summary: "The Federal Reserve indicates potential policy shifts following recent economic indicators.",
            url: "https://example.com/news1",
            time_published: new Date().toISOString(),
            overall_sentiment_score: 0.1,
            overall_sentiment_label: "Somewhat-Bullish"
          },
          {
            title: "Major Tech Companies Report Strong Quarterly Results",
            summary: "Leading technology companies exceed expectations in latest earnings reports.",
            url: "https://example.com/news2", 
            time_published: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
            overall_sentiment_score: 0.3,
            overall_sentiment_label: "Bullish"
          }
        ]
      };
    }

    return {
      success: true,
      data: mockData,
      responseTime: 10,
      source: 'mock (demo data)'
    };
  }

  async collectAllData(dateRange?: { from?: string; to?: string }): Promise<{
    news: APICallResult[];
    economic: APICallResult[];
    earnings: APICallResult[];
    sentiment: APICallResult[];
  }> {
    // Default to daily range (today-tomorrow) for backward compatibility
    const { from, to } = dateRange || this.getDefaultDateRange();

    // Collect news data - prioritize working sources with mock fallback
    const newsPromises = [
      this.callAPI('mock', 'news', { 
        from: from,
        to: to
      }),
      this.callAPI('alphavantage', 'news', { 
        function: 'NEWS_SENTIMENT',
        limit: 10,
        topics: 'technology,finance'
      })
    ];

    // Collect economic calendar data - mock data ensures results
    const economicPromises = [
      this.callAPI('mock', 'economic', {
        from: from,
        to: to
      }),
      this.callAPI('fmp', 'economic', {
        from: from,
        to: to
      })
    ];

    // Collect earnings data - mock data ensures results
    const earningsPromises: Promise<APICallResult>[] = [
      this.callAPI('mock', 'earnings', {
        from: from,
        to: to
      }),
      this.callAPI('fmp', 'earnings', {
        from: from,
        to: to
      })
    ];

    // Collect sentiment data - mock data provides baseline
    const sentimentPromises: Promise<APICallResult>[] = [
      this.callAPI('mock', 'news', {
        from: from,
        to: to
      }),
      this.callAPI('alphavantage', 'news', {
        function: 'NEWS_SENTIMENT',
        tickers: 'SPY,QQQ,AAPL,MSFT',
        limit: 50
      })
    ];

    const [newsResults, economicResults, earningsResults, sentimentResults] = await Promise.allSettled([
      Promise.allSettled(newsPromises),
      Promise.allSettled(economicPromises),
      Promise.allSettled(earningsPromises),
      Promise.allSettled(sentimentPromises)
    ]);

    return {
      news: this.extractResults(newsResults.status === 'fulfilled' ? newsResults.value : []),
      economic: this.extractResults(economicResults.status === 'fulfilled' ? economicResults.value : []),
      earnings: this.extractResults(earningsResults.status === 'fulfilled' ? earningsResults.value : []),
      sentiment: this.extractResults(sentimentResults.status === 'fulfilled' ? sentimentResults.value : [])
    };
  }

  private extractResults(settledResults: PromiseSettledResult<any>[]): APICallResult[] {
    return settledResults
      .map(result => {
        if (result.status === 'fulfilled') {
          return Array.isArray(result.value) ? result.value : [result.value];
        }
        return [];
      })
      .flat()
      .filter(result => result && typeof result === 'object');
  }

  async checkAPIHealth(): Promise<Record<string, { status: string; responseTime?: number; error?: string }>> {
    const healthResults: Record<string, any> = {};
    const today = new Date().toISOString().split('T')[0];
    
    // Check core APIs including mock fallback
    const activeAPIs = ['mock', 'alphavantage', 'fmp', 'yahoo_rss'];
    
    for (const apiName of activeAPIs) {
      if (!this.apis.has(apiName)) {
        healthResults[apiName] = {
          status: 'not_configured',
          error: 'API not registered'
        };
        continue;
      }

      try {
        let result;
        // Use appropriate endpoint and parameters for each API
        if (apiName === 'mock') {
          result = await this.callAPI(apiName, 'economic', { 
            from: today,
            to: today
          });
        } else if (apiName === 'alphavantage') {
          result = await this.callAPI(apiName, 'news', { 
            function: 'NEWS_SENTIMENT',
            limit: 1
          });
        } else if (apiName === 'fmp') {
          result = await this.callAPI(apiName, 'earnings', { 
            from: today,
            to: today
          });
        } else if (apiName === 'yahoo_rss') {
          result = await this.callAPI(apiName, 'news', {});
        } else {
          result = await this.callAPI(apiName, 'news', { limit: 1 });
        }
        
        healthResults[apiName] = {
          status: result.success ? 'healthy' : 'degraded',
          responseTime: result.responseTime,
          error: result.error
        };
      } catch (error) {
        healthResults[apiName] = {
          status: 'down',
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    }

    return healthResults;
  }

  getApiStatus(): Record<string, any> {
    const status: Record<string, any> = {};
    
    Array.from(this.apis.keys()).forEach(apiName => {
      const limiter = this.rateLimiters.get(apiName);
      const breaker = this.circuitBreakers.get(apiName);
      
      status[apiName] = {
        rateLimited: this.isRateLimited(apiName),
        circuitOpen: this.isCircuitOpen(apiName),
        requestsRemaining: limiter ? limiter.limit - limiter.requests.length : 0,
        failures: breaker?.failures || 0
      };
    });

    return status;
  }
}

export const apiManager = new APIManager();