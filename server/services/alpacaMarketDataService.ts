import WebSocket from 'ws';
import { EventEmitter } from 'events';

interface MarketDataTick {
  symbol: string;
  timestamp: number;
  price: number;
  volume?: number;
}

interface CandlestickData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

class AlpacaMarketDataService extends EventEmitter {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private subscribedSymbols = new Set<string>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 5000;

  // Futures symbol mapping from user symbols to Alpaca symbols
  private symbolMap: { [key: string]: string } = {
    'ES': 'ES',    // E-mini S&P 500
    'NQ': 'NQ',    // E-mini Nasdaq-100
    'YM': 'YM',    // E-mini Dow Jones
    'RTY': 'RTY',  // E-mini Russell 2000
    'MES': 'MES',  // Micro E-mini S&P 500
    'MNQ': 'MNQ',  // Micro E-mini Nasdaq-100
    'MYM': 'MYM',  // Micro E-mini Dow Jones
    'M2K': 'M2K'   // Micro E-mini Russell 2000
  };

  constructor() {
    super();
  }

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    try {
      // For now, we'll create a simulation since Alpaca might require credentials
      // In production, you would use: wss://stream.data.alpaca.markets/v1beta3/crypto
      // or the appropriate Alpaca futures data stream endpoint
      
      this.startSimulation();
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connected');
      
      console.log('Alpaca Market Data Service connected (simulation mode)');
    } catch (error) {
      console.error('Failed to connect to Alpaca Market Data:', error);
      this.handleReconnect();
    }
  }

  private startSimulation(): void {
    // Generate realistic price movements for testing
    // This will be replaced with real Alpaca WebSocket when credentials are available
    
    const basePrice: { [key: string]: number } = {
      'ES': 5850,
      'NQ': 20100,
      'YM': 42800,
      'RTY': 2240,
      'MES': 5850,
      'MNQ': 20100,
      'MYM': 42800,
      'M2K': 2240
    };

    // Simulate price updates every 1-5 seconds
    setInterval(() => {
      this.subscribedSymbols.forEach(symbol => {
        const currentPrice = basePrice[symbol] || 5850;
        const change = (Math.random() - 0.5) * 10; // Random change between -5 and +5
        const newPrice = currentPrice + change;
        basePrice[symbol] = newPrice;

        const tick: MarketDataTick = {
          symbol,
          timestamp: Date.now(),
          price: parseFloat(newPrice.toFixed(2)),
          volume: Math.floor(Math.random() * 1000) + 100
        };

        this.emit('tick', tick);
      });
    }, Math.random() * 4000 + 1000); // 1-5 seconds
  }

  async subscribe(symbols: string[]): Promise<void> {
    if (!this.isConnected) {
      await this.connect();
    }

    symbols.forEach(symbol => {
      if (this.symbolMap[symbol]) {
        this.subscribedSymbols.add(symbol);
        console.log(`Subscribed to ${symbol} market data`);
      }
    });
  }

  async unsubscribe(symbols: string[]): Promise<void> {
    symbols.forEach(symbol => {
      this.subscribedSymbols.delete(symbol);
      console.log(`Unsubscribed from ${symbol} market data`);
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.subscribedSymbols.clear();
    this.emit('disconnected');
    console.log('Alpaca Market Data Service disconnected');
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      
      setTimeout(() => {
        this.connect();
      }, this.reconnectInterval);
    } else {
      console.error('Max reconnection attempts reached. Please check your connection.');
      this.emit('error', new Error('Max reconnection attempts reached'));
    }
  }

  // Get historical candlestick data
  async getHistoricalData(symbol: string, timeframe: string, limit: number = 100): Promise<CandlestickData[]> {
    // In production, this would fetch from Alpaca's REST API
    // For now, generate simulated historical data
    
    const data: CandlestickData[] = [];
    const basePrice = this.getBasePrice(symbol);
    const now = Date.now();
    const intervalMs = this.getIntervalMs(timeframe);
    
    for (let i = limit - 1; i >= 0; i--) {
      const time = Math.floor((now - (i * intervalMs)) / 1000);
      const open = basePrice + (Math.random() - 0.5) * 50;
      const close = open + (Math.random() - 0.5) * 20;
      const high = Math.max(open, close) + Math.random() * 10;
      const low = Math.min(open, close) - Math.random() * 10;
      
      data.push({
        time,
        open: parseFloat(open.toFixed(2)),
        high: parseFloat(high.toFixed(2)),
        low: parseFloat(low.toFixed(2)),
        close: parseFloat(close.toFixed(2)),
        volume: Math.floor(Math.random() * 10000) + 1000
      });
    }
    
    return data;
  }

  private getBasePrice(symbol: string): number {
    const prices: { [key: string]: number } = {
      'ES': 5850, 'MES': 5850,
      'NQ': 20100, 'MNQ': 20100,
      'YM': 42800, 'MYM': 42800,
      'RTY': 2240, 'M2K': 2240
    };
    return prices[symbol] || 5850;
  }

  private getIntervalMs(timeframe: string): number {
    const intervals: { [key: string]: number } = {
      '1m': 60 * 1000,
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '1d': 24 * 60 * 60 * 1000
    };
    return intervals[timeframe] || intervals['5m'];
  }

  getAvailableSymbols(): string[] {
    return Object.keys(this.symbolMap);
  }

  isSymbolSupported(symbol: string): boolean {
    return symbol in this.symbolMap;
  }
}

export default AlpacaMarketDataService;
export { MarketDataTick, CandlestickData };