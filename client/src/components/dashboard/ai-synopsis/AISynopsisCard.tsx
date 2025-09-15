import React from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Brain, Target } from 'lucide-react';
import { useAISynopsis } from './hooks/useAISynopsis';
import { MarketEnvironment } from './MarketEnvironment';
import { EconomicEvents } from './EconomicEvents';
import { EarningsCalendar } from './EarningsCalendar';
import { TradingBias } from './TradingBias';
import { RiskFactors } from './RiskFactors';
import { RefreshButton } from './RefreshButton';
import { LoadingState } from './LoadingState';
import { ErrorState } from './ErrorState';

export const AISynopsisCard = () => {
  const { 
    synopsis, 
    metadata,
    loading, 
    error, 
    lastUpdated, 
    refresh,
    clearError
  } = useAISynopsis();

  const handleRefresh = () => {
    clearError();
    refresh();
  };

  const handleRetry = () => {
    clearError();
    refresh();
  };

  const formatLastUpdated = (timestamp?: string) => {
    if (!timestamp) return 'Never';
    
    const now = new Date();
    const updated = new Date(timestamp);
    const diffMs = now.getTime() - updated.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  if (loading && !synopsis) {
    return (
      <Card className="mb-6 border-2 border-blue-100 bg-gradient-to-br from-blue-50/50 to-indigo-50/50">
        <CardHeader>
          <div className="flex items-center gap-3">
            <Brain className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-900">AI Market Synopsis</h3>
          </div>
        </CardHeader>
        <CardContent>
          <LoadingState />
        </CardContent>
      </Card>
    );
  }

  if (error && !synopsis) {
    return (
      <Card className="mb-6 border-2 border-blue-100 bg-gradient-to-br from-blue-50/50 to-indigo-50/50">
        <CardHeader>
          <div className="flex items-center gap-3">
            <Brain className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-900">AI Market Synopsis</h3>
          </div>
        </CardHeader>
        <CardContent>
          <ErrorState error={error} onRetry={handleRetry} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mb-6 border-2 border-blue-100 bg-gradient-to-br from-blue-50/50 to-indigo-50/50">
      <CardHeader>
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Brain className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-900">AI Market Synopsis</h3>
            
            {metadata?.qualityScore && (
              <Badge variant="outline" className="text-xs">
                {Math.round(metadata.qualityScore * 100)}% Quality
              </Badge>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {lastUpdated && (
              <div className="flex items-center gap-1 text-sm text-gray-500">
                <Clock className="h-3 w-3" />
                <span>{formatLastUpdated(lastUpdated)}</span>
                {metadata?.cached && (
                  <Badge variant="outline" className="text-xs ml-1">
                    Cached
                  </Badge>
                )}
              </div>
            )}
            
            <RefreshButton onClick={handleRefresh} loading={loading} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-red-800 text-sm">{error}</p>
            <button 
              onClick={handleRetry}
              className="text-red-700 underline text-sm mt-1"
            >
              Try again
            </button>
          </div>
        )}

        {synopsis ? (
          <>
            <MarketEnvironment data={synopsis.marketEnvironment} />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <EconomicEvents events={synopsis.economicEvents} />
              <EarningsCalendar earnings={synopsis.earnings} />
            </div>
            
            <TradingBias bias={synopsis.tradingBias} />
            <RiskFactors factors={synopsis.riskFactors} />
          </>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Brain className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">No synopsis available</p>
            <p className="text-sm">Click refresh to generate your daily market analysis</p>
          </div>
        )}
      </CardContent>

      {metadata && (
        <CardFooter className="border-t bg-gray-50/50">
          <div className="flex items-center justify-between w-full text-xs text-gray-600">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Target className="h-3 w-3" />
                {metadata.sources.length} sources
              </span>
              <span>
                Data: {metadata.dataFreshness}
              </span>
            </div>
            
            <div className="text-right">
              <div>Sources: {metadata.sources.join(', ')}</div>
            </div>
          </div>
        </CardFooter>
      )}
    </Card>
  );
};