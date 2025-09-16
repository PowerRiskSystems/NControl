import { useState, useRef, useEffect } from 'react';
import TradingViewChart, { TradingViewChartRef } from '@/components/charts/tradingview-chart';
import { useChartData } from '@/hooks/useChartData';
import { useChartPreferences } from '@/hooks/useChartPreferences';
import { cn } from '@/lib/utils';

type ContractType = 'mini' | 'micro';
type Timeframe = '1m' | '5m' | '15m' | '1h' | '1d';

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '1d'];

const INDICATORS = [
  { id: 'volume', name: 'Vol' },
  { id: 'sma20', name: 'SMA20' },
  { id: 'sma50', name: 'SMA50' },
  { id: 'rsi', name: 'RSI' }
];

export default function Charts() {
  const chartRef = useRef<TradingViewChartRef>(null);
  const { symbols, historicalData, loading, error, fetchHistoricalData } = useChartData();
  const { 
    preferences, 
    loading: preferencesLoading, 
    updatePreference, 
    updatePreferences 
  } = useChartPreferences();
  
  // State management - initialized from preferences
  const [selectedSymbol, setSelectedSymbol] = useState(preferences.lastSymbol);
  const [contractType, setContractType] = useState<ContractType>(preferences.contractType);
  const [selectedTimeframe, setSelectedTimeframe] = useState<Timeframe>(preferences.timeframe);
  const [activeIndicators, setActiveIndicators] = useState<Record<string, boolean>>(preferences.indicators);

  // Update local state when preferences change
  useEffect(() => {
    if (!preferencesLoading) {
      setSelectedSymbol(preferences.lastSymbol);
      setContractType(preferences.contractType);
      setSelectedTimeframe(preferences.timeframe);
      setActiveIndicators(preferences.indicators);
    }
  }, [preferences, preferencesLoading]);

  // Get current symbol list based on contract type
  const currentSymbols = contractType === 'mini' ? symbols.mini : symbols.micro;

  // Find current symbol data
  const currentSymbolData = currentSymbols.find(s => s.symbol === selectedSymbol) || currentSymbols[0];

  // Load initial data when symbols are available or preferences change
  useEffect(() => {
    if (currentSymbols.length > 0 && selectedSymbol && !preferencesLoading) {
      fetchHistoricalData(selectedSymbol, selectedTimeframe);
    }
  }, [currentSymbols, selectedSymbol, selectedTimeframe, fetchHistoricalData, preferencesLoading]);

  // Handle symbol selection
  const handleSymbolSelect = (symbol: string) => {
    setSelectedSymbol(symbol);
    updatePreference('lastSymbol', symbol);
  };

  // Handle contract type change
  const handleContractTypeChange = (type: ContractType) => {
    setContractType(type);
    updatePreference('contractType', type);
    
    // Update selected symbol to first symbol of new contract type if current doesn't exist
    const newSymbols = type === 'mini' ? symbols.mini : symbols.micro;
    if (!newSymbols.find(s => s.symbol === selectedSymbol)) {
      const newSymbol = newSymbols[0]?.symbol || 'ES';
      setSelectedSymbol(newSymbol);
      updatePreference('lastSymbol', newSymbol);
    }
  };

  // Handle timeframe change
  const handleTimeframeChange = (timeframe: Timeframe) => {
    setSelectedTimeframe(timeframe);
    updatePreference('timeframe', timeframe);
  };

  // Handle indicator toggle
  const handleIndicatorToggle = (indicatorId: string) => {
    const newIndicators = {
      ...activeIndicators,
      [indicatorId]: !activeIndicators[indicatorId]
    };
    setActiveIndicators(newIndicators);
    updatePreference('indicators', newIndicators);
  };

  if (error) {
    return (
      <div className="flex-1 h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg font-semibold">Error Loading Charts</div>
          <p className="text-muted-foreground">{error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold text-foreground">Charts</h1>
          </div>
          <div className="flex items-center space-x-4">
            {/* Current Symbol Display */}
            <div className="flex items-center space-x-2">
              <div className="text-sm text-muted-foreground">Symbol:</div>
              <div className="px-3 py-1 bg-muted rounded text-sm font-medium">
                {selectedSymbol}
                {currentSymbolData?.price && ` - ${currentSymbolData.price}`}
              </div>
            </div>
            {/* Live Indicator */}
            <div className="flex items-center space-x-1">
              <div className={cn(
                "w-2 h-2 rounded-full animate-pulse",
                loading ? "bg-yellow-500" : "bg-green-500"
              )}></div>
              <span className="text-sm text-muted-foreground">
                {loading ? "LOADING" : "LIVE"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="flex h-[calc(100vh-73px)]">
        {/* Chart Container */}
        <div className="flex-1 flex flex-col">
          {/* Chart Controls */}
          <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card/50">
            {/* Timeframe Controls */}
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">Timeframe:</span>
              {TIMEFRAMES.map((timeframe) => (
                <button
                  key={timeframe}
                  onClick={() => handleTimeframeChange(timeframe as Timeframe)}
                  disabled={loading}
                  className={cn(
                    "px-3 py-1 text-sm rounded transition-colors",
                    timeframe === selectedTimeframe
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground",
                    loading && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {timeframe}
                </button>
              ))}
            </div>
            
            {/* Indicators */}
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">Indicators:</span>
              {INDICATORS.map((indicator) => (
                <button
                  key={indicator.id}
                  onClick={() => handleIndicatorToggle(indicator.id)}
                  className={cn(
                    "px-2 py-1 text-xs rounded transition-colors",
                    activeIndicators[indicator.id]
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {indicator.name}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Display */}
          <div className="flex-1 bg-card border-r border-border relative">
            {loading && historicalData.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center space-y-4">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
                  <p className="text-sm text-muted-foreground">Loading chart data...</p>
                </div>
              </div>
            ) : historicalData.length > 0 ? (
              <TradingViewChart
                ref={chartRef}
                data={historicalData}
                symbol={selectedSymbol}
                className="w-full h-full"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center space-y-4">
                  <div className="text-muted-foreground">No data available</div>
                  <button 
                    onClick={() => fetchHistoricalData(selectedSymbol, selectedTimeframe)}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Symbol Selector Panel */}
        <div className="w-80 bg-card border-l border-border">
          <div className="p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Select Symbol</h3>
            
            {/* Contract Type Tabs */}
            <div className="flex mb-4 bg-muted rounded-lg p-1">
              <button 
                onClick={() => handleContractTypeChange('mini')}
                className={cn(
                  "flex-1 py-2 text-sm font-medium rounded-md transition-colors",
                  contractType === 'mini'
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Mini Contracts
              </button>
              <button 
                onClick={() => handleContractTypeChange('micro')}
                className={cn(
                  "flex-1 py-2 text-sm font-medium rounded-md transition-colors",
                  contractType === 'micro'
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Micro Contracts
              </button>
            </div>

            {/* Symbol List */}
            <div className="space-y-2">
              {currentSymbols.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Loading symbols...
                </div>
              ) : (
                currentSymbols.map((item) => (
                  <div
                    key={item.symbol}
                    onClick={() => handleSymbolSelect(item.symbol)}
                    className={cn(
                      "p-3 rounded-lg border cursor-pointer transition-colors",
                      item.symbol === selectedSymbol
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-foreground">{item.symbol}</span>
                          <span className="text-xs text-muted-foreground">({item.contract})</span>
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">{item.name}</div>
                      </div>
                      {item.price && item.change && (
                        <div className="text-right">
                          <div className="text-sm font-semibold text-foreground">{item.price}</div>
                          <div className={cn(
                            "text-xs",
                            item.change.startsWith('+') ? 'text-green-500' : 'text-red-500'
                          )}>
                            {item.change}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}