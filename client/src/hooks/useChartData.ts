import { useState, useEffect, useCallback } from 'react';
import { CandlestickData, Time } from 'lightweight-charts';

interface SymbolData {
  symbol: string;
  name: string;
  price?: string;
  change?: string;
  contract: string;
}

interface ChartSymbols {
  mini: SymbolData[];
  micro: SymbolData[];
}

export function useChartData() {
  const [symbols, setSymbols] = useState<ChartSymbols>({ mini: [], micro: [] });
  const [historicalData, setHistoricalData] = useState<CandlestickData<Time>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch available symbols
  const fetchSymbols = useCallback(async () => {
    try {
      const response = await fetch('/api/charts/symbols');
      if (!response.ok) {
        throw new Error('Failed to fetch symbols');
      }
      const data = await response.json();
      setSymbols(data);
    } catch (err) {
      console.error('Error fetching symbols:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch symbols');
    }
  }, []);

  // Fetch historical data for a symbol
  const fetchHistoricalData = useCallback(async (
    symbol: string, 
    timeframe: string = '5m', 
    limit: number = 100
  ) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(
        `/api/charts/historical/${symbol}?timeframe=${timeframe}&limit=${limit}`
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch historical data');
      }
      
      const data = await response.json();
      
      // Convert the data to the format expected by TradingView
      const chartData: CandlestickData<Time>[] = data.map((item: any) => ({
        time: item.time as Time,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close
      }));
      
      setHistoricalData(chartData);
    } catch (err) {
      console.error('Error fetching historical data:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch historical data');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize symbols on mount
  useEffect(() => {
    fetchSymbols();
  }, [fetchSymbols]);

  return {
    symbols,
    historicalData,
    loading,
    error,
    fetchHistoricalData,
    refreshSymbols: fetchSymbols
  };
}