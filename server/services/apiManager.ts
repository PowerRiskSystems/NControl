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
    // News APIs
    this.registerAPI('marketaux', {
      baseURL: 'https://api.marketaux.com/v1',
      keyEnvVar: 'MARKETAUX_API_KEY',
      rateLimit: { requests: 100, windowMs: 24 * 60 * 60 * 1000 },
      priority: 1,
      timeout: 10000,
      endpoints: {
        news: '/news/all'
      }
    });

    this.registerAPI('finnhub', {
      baseURL: 'https://finnhub.io/api/v1',
      keyEnvVar: 'FINNHUB_API_KEY',
      rateLimit: { requests: 60, windowMs: 60 * 1000 },
      priority: 1,
      timeout: 10000,
      endpoints: {
        news: '/company-news',
        sentiment: '/news-sentiment',
        earnings: '/calendar/earnings'
      }
    });

    // Economic Calendar APIs
    this.registerAPI('tradingeconomics', {
      baseURL: 'https://api.tradingeconomics.com',
      keyEnvVar: 'TRADING_ECONOMICS_KEY',
      rateLimit: { requests: 1000, windowMs: 60 * 60 * 1000 },
      priority: 2,
      timeout: 10000,
      endpoints: {
        calendar: '/calendar'
      }
    });

    // Earnings APIs
    this.registerAPI('apiNinjas', {
      baseURL: 'https://api.api-ninjas.com/v1',
      keyEnvVar: 'API_NINJAS_KEY',
      rateLimit: { requests: 100000, windowMs: 30 * 24 * 60 * 60 * 1000 },
      priority: 3,
      timeout: 10000,
      endpoints: {
        earnings: '/earnings'
      }
    });

    // Free APIs (no key required) - using alternative endpoint
    this.registerAPI('newsapi', {
      baseURL: 'https://newsapi.org/v2',
      keyEnvVar: 'NEWS_API_KEY',
      rateLimit: { requests: 1000, windowMs: 24 * 60 * 60 * 1000 },
      priority: 4,
      timeout: 10000,
      endpoints: {
        news: '/everything'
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
      const url = new URL(config.endpoints[endpoint] || endpoint, config.baseURL);
      
      // Add API key if required
      if (config.keyEnvVar && process.env[config.keyEnvVar]) {
        if (apiName === 'finnhub') {
          url.searchParams.append('token', process.env[config.keyEnvVar]);
        } else if (apiName === 'tradingeconomics') {
          url.searchParams.append('c', process.env[config.keyEnvVar]);
        } else if (apiName === 'apiNinjas') {
          // API Ninjas uses header authentication
        } else if (apiName === 'newsapi') {
          url.searchParams.append('apiKey', process.env[config.keyEnvVar]);
        } else {
          url.searchParams.append('api_token', process.env[config.keyEnvVar]);
        }
      }

      // Add other parameters
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });

      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'User-Agent': 'TradeFlow-AI-Synopsis/1.0'
      };

      // Add API-specific headers
      if (apiName === 'apiNinjas' && process.env[config.keyEnvVar]) {
        headers['X-Api-Key'] = process.env[config.keyEnvVar];
      }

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

  async collectAllData(): Promise<{
    news: APICallResult[];
    economic: APICallResult[];
    earnings: APICallResult[];
    sentiment: APICallResult[];
  }> {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Collect news data from multiple sources
    const newsPromises = [
      this.callAPI('marketaux', 'news', { 
        filter_entities: true,
        limit: 10,
        language: 'en'
      }),
      this.callAPI('finnhub', 'news', {
        symbol: 'AAPL',
        from: today,
        to: today
      }),
      this.callAPI('newsapi', 'news', {
        q: 'stock market trading',
        sortBy: 'publishedAt',
        language: 'en',
        pageSize: 10
      })
    ];

    // Collect economic calendar data
    const economicPromises = [
      this.callAPI('tradingeconomics', 'calendar', {
        d1: today,
        d2: tomorrow
      }),
      this.callAPI('finnhub', 'earnings', {
        from: today,
        to: tomorrow
      })
    ];

    // Collect earnings data
    const earningsPromises = [
      this.callAPI('apiNinjas', 'earnings', {
        ticker: 'AAPL,MSFT,GOOGL,AMZN,TSLA' // Major stocks
      })
    ];

    // Collect sentiment data
    const sentimentPromises = [
      this.callAPI('finnhub', 'sentiment', {
        symbol: 'SPY'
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
    
    for (const [apiName] of this.apis) {
      try {
        let result;
        // Use appropriate endpoint and parameters for each API
        if (apiName === 'marketaux') {
          result = await this.callAPI(apiName, 'news', { limit: 1 });
        } else if (apiName === 'finnhub') {
          result = await this.callAPI(apiName, 'news', { symbol: 'AAPL', from: today, to: today });
        } else if (apiName === 'tradingeconomics') {
          result = await this.callAPI(apiName, 'calendar', { d1: today, d2: today });
        } else if (apiName === 'apiNinjas') {
          result = await this.callAPI(apiName, 'earnings', { ticker: 'AAPL' });
        } else if (apiName === 'newsapi') {
          result = await this.callAPI(apiName, 'news', { q: 'stocks', pageSize: 1 });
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
    
    for (const [apiName] of this.apis) {
      const limiter = this.rateLimiters.get(apiName);
      const breaker = this.circuitBreakers.get(apiName);
      
      status[apiName] = {
        rateLimited: this.isRateLimited(apiName),
        circuitOpen: this.isCircuitOpen(apiName),
        requestsRemaining: limiter ? limiter.limit - limiter.requests.length : 0,
        failures: breaker?.failures || 0
      };
    }

    return status;
  }
}

export const apiManager = new APIManager();