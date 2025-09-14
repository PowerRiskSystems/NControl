import { useEffect } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  RefreshCw, 
  Settings, 
  Clock, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  AlertTriangle,
  Target,
  Calendar,
  Building2,
  Brain
} from 'lucide-react';
import { useAISynopsisStore } from '@/stores/ai-synopsis-store';
import { SynopsisContent } from './SynopsisContent';
import { SettingsModal } from './SettingsModal';
import { cn } from '@/lib/utils';

export function AISynopsisCard() {
  const {
    synopsis,
    metadata,
    weekRange,
    isLoading,
    isRefreshing,
    error,
    lastUpdated,
    viewMode,
    showSettings,
    fetchSynopsis,
    fetchPreferences,
    refreshData,
    setShowSettings,
    setViewMode,
    clearError
  } = useAISynopsisStore();

  useEffect(() => {
    // Fetch preferences first, then synopsis
    fetchPreferences().then(() => {
      fetchSynopsis();
    });
  }, [fetchSynopsis, fetchPreferences]);

  const handleRefresh = () => {
    clearError();
    refreshData();
  };

  const handleRetry = () => {
    clearError();
    fetchSynopsis();
  };

  const getSentimentIcon = (sentiment?: string) => {
    switch (sentiment) {
      case 'bullish':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'bearish':
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getSentimentBadgeColor = (sentiment?: string) => {
    switch (sentiment) {
      case 'bullish':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'bearish':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getQualityBadgeColor = (score?: number) => {
    if (!score) return 'bg-gray-100 text-gray-800';
    if (score >= 0.8) return 'bg-green-100 text-green-800';
    if (score >= 0.6) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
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

  const formatWeekRange = (weekRange?: { from: string; to: string }) => {
    if (!weekRange) return '';
    
    const fromDate = new Date(weekRange.from);
    const toDate = new Date(weekRange.to);
    
    const formatDate = (date: Date) => {
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });
    };
    
    return `${formatDate(fromDate)} - ${formatDate(toDate)}`;
  };

  const getTitle = () => {
    if (viewMode === 'weekly') {
      const weekRangeText = weekRange ? ` (${formatWeekRange(weekRange)})` : '';
      return `Weekly Trading Synopsis${weekRangeText}`;
    }
    return 'Daily Trading Synopsis';
  };

  return (
    <>
      <Card className="ai-synopsis-card mb-6 border-2 border-blue-100 bg-gradient-to-br from-blue-50/50 to-indigo-50/50">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-blue-600" />
                <h3 className="text-lg font-bold text-gray-900">{getTitle()}</h3>
              </div>
              
              {/* Daily/Weekly Toggle */}
              <div className="flex items-center bg-gray-100 rounded-lg p-1" data-testid="view-mode-toggle">
                <Button
                  variant={viewMode === 'daily' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('daily')}
                  disabled={isLoading || isRefreshing}
                  className={cn(
                    "px-3 py-1 text-xs font-medium transition-all",
                    viewMode === 'daily' 
                      ? "bg-white text-gray-900 shadow-sm" 
                      : "text-gray-600 hover:text-gray-900"
                  )}
                  data-testid="button-daily-view"
                >
                  Daily
                </Button>
                <Button
                  variant={viewMode === 'weekly' ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setViewMode('weekly')}
                  disabled={isLoading || isRefreshing}
                  className={cn(
                    "px-3 py-1 text-xs font-medium transition-all",
                    viewMode === 'weekly' 
                      ? "bg-white text-gray-900 shadow-sm" 
                      : "text-gray-600 hover:text-gray-900"
                  )}
                  data-testid="button-weekly-view"
                >
                  Weekly
                </Button>
              </div>
              
              {synopsis?.marketEnvironment && (
                <div className="flex items-center gap-2">
                  {getSentimentIcon(synopsis.marketEnvironment.sentiment)}
                  <Badge className={cn("text-xs", getSentimentBadgeColor(synopsis.marketEnvironment.sentiment))}>
                    {synopsis.marketEnvironment.sentiment?.toUpperCase() || 'NEUTRAL'}
                  </Badge>
                </div>
              )}
              
              {metadata?.qualityScore && (
                <Badge className={cn("text-xs", getQualityBadgeColor(metadata.qualityScore))}>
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
              
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isLoading || isRefreshing}
                className="gap-1"
              >
                <RefreshCw className={cn("h-3 w-3", (isLoading || isRefreshing) && "animate-spin")} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSettings(true)}
                className="gap-1"
              >
                <Settings className="h-3 w-3" />
                Settings
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <Alert className="border-red-200 bg-red-50">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">
                {error}
                <Button 
                  variant="link" 
                  size="sm" 
                  onClick={handleRetry}
                  className="ml-2 p-0 h-auto text-red-700 underline"
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {isLoading && !synopsis ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-32 w-full" />
            </div>
          ) : synopsis ? (
            <SynopsisContent synopsis={synopsis} viewMode={viewMode} />
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Brain className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium">No synopsis available</p>
              <p className="text-sm">Click refresh to generate your {viewMode} market analysis</p>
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
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {metadata.dataFreshness}
                </span>
                {synopsis?.personalizedInsights && (
                  <span className="flex items-center gap-1">
                    <Building2 className="h-3 w-3" />
                    Personalized
                  </span>
                )}
              </div>
              
              <div className="text-right">
                <div>Sources: {metadata.sources.join(', ')}</div>
              </div>
            </div>
          </CardFooter>
        )}
      </Card>

      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)} 
      />
    </>
  );
}