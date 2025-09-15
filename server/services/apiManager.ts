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
      ttl: 2 * 60 * 1000 // Reduced to 2 minutes for fresher data
    });
    this.initializeAPIs();
  }

  private initializeAPIs() {
    // Configure multiple API sources for maximum data coverage
    
    // MarketAux - News and market data (priority 1 - we have key)  
    this.registerAPI('marketaux', {
      baseURL: 'https://api.marketaux.com',
      keyEnvVar: 'MARKETAUX_API_KEY',
      rateLimit: { requests: 100, windowMs: 24 * 60 * 60 * 1000 },
      priority: 1,
      timeout: 10000,
      endpoints: {
        news: '/v1/news/all'
      }
    });

    // Finnhub - Stock data, news, earnings (priority 2 - we have key)
    this.registerAPI('finnhub', {
      baseURL: 'https://finnhub.io',
      keyEnvVar: 'FINNHUB_API_KEY',
      rateLimit: { requests: 60, windowMs: 60 * 1000 }, // 60 calls per minute
      priority: 2,
      timeout: 10000,
      endpoints: {
        news: '/api/v1/news',
        earnings: '/api/v1/calendar/earnings'
        // Note: economic calendar requires premium subscription
      }
    });

    // Alpha Vantage - News sentiment (priority 3 - free with demo key)
    this.registerAPI('alphavantage', {
      baseURL: 'https://www.alphavantage.co/query',
      keyEnvVar: 'ALPHA_VANTAGE_API_KEY',
      rateLimit: { requests: 25, windowMs: 24 * 60 * 60 * 1000 },
      priority: 3,
      timeout: 10000,
      endpoints: {
        news: ''
      }
    });

    // Financial Modeling Prep - Economic calendar and earnings (priority 4 - free tier)
    this.registerAPI('fmp', {
      baseURL: 'https://financialmodelingprep.com',
      keyEnvVar: 'FMP_API_KEY',
      rateLimit: { requests: 250, windowMs: 24 * 60 * 60 * 1000 },
      priority: 4,
      timeout: 10000,
      endpoints: {
        earnings: '/api/v3/earning_calendar',
        economic: '/api/v3/economic_calendar'
      }
    });

    // Trading Economics - Economic calendar (priority 5 - free endpoints available)
    this.registerAPI('tradingeconomics', {
      baseURL: 'https://api.tradingeconomics.com',
      keyEnvVar: 'TRADING_ECONOMICS_API_KEY', // Optional
      rateLimit: { requests: 100, windowMs: 60 * 60 * 1000 },
      priority: 5,
      timeout: 10000,
      endpoints: {
        economic: '/calendar'
      }
    });

    // Yahoo Finance RSS - Free news (priority 6)
    this.registerAPI('yahoo_rss', {
      baseURL: 'https://feeds.finance.yahoo.com/rss/2.0',
      keyEnvVar: '', // No API key required
      rateLimit: { requests: 100, windowMs: 60 * 60 * 1000 },
      priority: 6,
      timeout: 8000,
      endpoints: {
        news: '/headline'
      }
    });

    // Polygon.io - Free tier for basic market data (priority 7)
    this.registerAPI('polygon', {
      baseURL: 'https://api.polygon.io',
      keyEnvVar: 'POLYGON_API_KEY',
      rateLimit: { requests: 5, windowMs: 60 * 1000 }, // 5 calls per minute on free tier
      priority: 7,
      timeout: 10000,
      endpoints: {
        news: '/v2/reference/news'
      }
    });

    // Alpha Vantage Economic Indicators - Free (priority 8)
    this.registerAPI('alphavantage_economic', {
      baseURL: 'https://www.alphavantage.co/query',
      keyEnvVar: 'ALPHA_VANTAGE_API_KEY',
      rateLimit: { requests: 25, windowMs: 24 * 60 * 60 * 1000 },
      priority: 8,
      timeout: 10000,
      endpoints: {
        economic: ''
      }
    });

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
      // Check if we should try again (2 minutes after last failure)
      if (Date.now() - breaker.lastFailure > 2 * 60 * 1000) {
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
      
      // More lenient for Trading Economics - our main economic data source
      const threshold = apiName === 'tradingeconomics' ? 15 : 8;
      if (breaker.failures >= threshold) {
        breaker.isOpen = true;
        console.log(`Circuit breaker opened for ${apiName} after ${breaker.failures} failures`);
      }
    }
  }

  // Method to reset circuit breakers for testing
  resetCircuitBreakers() {
    console.log('Resetting all circuit breakers');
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
      const endpointPath = config.endpoints[endpoint] || endpoint;
      const url = new URL(endpointPath, config.baseURL);
      
      // Add API key based on API type
      if (config.keyEnvVar && process.env[config.keyEnvVar] && process.env[config.keyEnvVar] !== 'demo') {
        const apiKey = process.env[config.keyEnvVar]!;
        
        if (apiName === 'marketaux') {
          url.searchParams.append('api_token', apiKey);
        } else if (apiName === 'finnhub') {
          url.searchParams.append('token', apiKey);
        } else if (apiName === 'alphavantage' || apiName === 'alphavantage_economic') {
          url.searchParams.append('apikey', apiKey);
        } else if (apiName === 'fmp') {
          url.searchParams.append('apikey', apiKey);
        } else if (apiName === 'tradingeconomics') {
          url.searchParams.append('c', apiKey);
        } else if (apiName === 'polygon') {
          url.searchParams.append('apikey', apiKey);
        } else {
          url.searchParams.append('apikey', apiKey);
        }
      } else if (apiName === 'alphavantage') {
        // Use demo key for Alpha Vantage
        url.searchParams.append('apikey', 'demo');
      } else if (apiName === 'fmp') {
        // Use demo key for FMP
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


  async collectAllData(dateRange?: { from?: string; to?: string }): Promise<{
    news: APICallResult[];
    economic: APICallResult[];
    earnings: APICallResult[];
    sentiment: APICallResult[];
  }> {
    const { from, to } = dateRange || this.getDefaultDateRange();

    // Collect news data from multiple sources
    const newsPromises = [
      this.callAPI('marketaux', 'news', { 
        countries: 'us',
        limit: 10,
        language: 'en'
      }),
      this.callAPI('finnhub', 'news', { 
        category: 'general',
        minId: '0'
      }),
      this.callAPI('alphavantage', 'news', { 
        function: 'NEWS_SENTIMENT',
        limit: 10,
        topics: 'technology,finance'
      })
    ];

    // Collect economic calendar data from multiple sources
    const economicPromises = [
      this.callAPI('tradingeconomics', 'economic', {
        c: 'guest:guest' // Free guest access - this is our main economic source
        // Note: Removed country filter to get all events, then filter in processing
      }),
      this.callAPI('fmp', 'economic', {
        from: from,
        to: to
      })
      // Note: Finnhub economic calendar requires premium subscription
    ];

    // Collect earnings data from multiple sources
    const earningsPromises = [
      this.callAPI('finnhub', 'earnings', {
        from: from,
        to: to
      }),
      this.callAPI('fmp', 'earnings', {
        from: from,
        to: to
      })
    ];

    // Collect sentiment data
    const sentimentPromises = [
      this.callAPI('finnhub', 'news', { 
        category: 'general',
        minId: '0'
      }),
      this.callAPI('alphavantage', 'news', {
        function: 'NEWS_SENTIMENT',
        tickers: 'SPY,QQQ,AAPL,MSFT',
        limit: 20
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

  private extractResults(settledResults: PromiseSettledResult<APICallResult>[]): APICallResult[] {
    return settledResults
      .map(result => {
        if (result.status === 'fulfilled' && result.value) {
          return result.value;
        }
        return null;
      })
      .filter(result => result !== null) as APICallResult[];
  }

  async checkAPIHealth(): Promise<Record<string, { status: string; responseTime?: number; error?: string }>> {
    const healthResults: Record<string, any> = {};
    const today = new Date().toISOString().split('T')[0];
    
    // Check all configured APIs in priority order
    const activeAPIs = ['marketaux', 'finnhub', 'alphavantage', 'fmp', 'tradingeconomics', 'yahoo_rss'];
    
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
        if (apiName === 'marketaux') {
          result = await this.callAPI(apiName, 'news', { 
            countries: 'us',
            limit: 1,
            language: 'en'
          });
        } else if (apiName === 'finnhub') {
          result = await this.callAPI(apiName, 'news', { 
            category: 'general'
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
        } else if (apiName === 'tradingeconomics') {
          result = await this.callAPI(apiName, 'economic', {
            c: 'guest:guest'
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