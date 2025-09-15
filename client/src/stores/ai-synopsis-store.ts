import { create } from 'zustand';

interface MarketEnvironment {
  sentiment: 'bullish' | 'bearish' | 'neutral';
  description: string;
  keyFactors: string[];
  // Weekly-specific fields
  marketRegime?: 'good_news_is_bad_news' | 'bad_news_is_good_news' | 'growth_supportive' | 'risk_off';
  regimeDescription?: string;
  currentDrivers?: string[];
}

// Scenario structure for beat/miss analysis
interface EventScenario {
  threshold: string;
  probability: string;
  marketImpact: string;
  tradingActions: string[];
}

interface EventScenarios {
  beat: EventScenario;
  miss: EventScenario;
  inline: EventScenario;
}

// Weekly economic event structure
interface WeeklyEconomicEvent {
  event: string;
  releaseDate: string;
  importance: 'high' | 'medium' | 'low';
  forecast: string;
  previous?: string;
  scenarios: EventScenarios;
  marketSensitivity: string;
}

// Daily economic events (enhanced structure)
interface EconomicEvents {
  impact: 'high' | 'medium' | 'low';
  description: string;
  upcomingEvents: string[];
  detailedEvents?: Array<{
    event: string;
    date: string;
    time?: string;
    impact: 'high' | 'medium' | 'low';
    country: string;
    forecast?: string;
    previous?: string;
    scenarios?: {
      beat: {
        threshold: string;
        marketImpact: string;
        tradingActions: string[];
      };
      miss: {
        threshold: string;
        marketImpact: string;
        tradingActions: string[];
      };
    };
  }>;
}

// Weekly economic events structure
interface WeeklyEconomicEvents {
  weekSummary: string;
  keyEvents: WeeklyEconomicEvent[];
  overallImpact: 'high' | 'medium' | 'low';
}

interface Earnings {
  impact: 'high' | 'medium' | 'low';
  description: string;
  keyCompanies: string[];
}

interface TradingRecommendations {
  shortTerm: string[];
  riskFactors: string[];
  opportunities: string[];
}

// Weekly trading recommendations
interface WeeklyTradingRecommendations {
  weeklyFocus: string[];
  keyLevels: {
    asset: string;
    supportLevel: string;
    resistanceLevel: string;
    significance: string;
  }[];
  hedgingStrategies: string[];
  riskFactors: string[];
  opportunities: string[];
}

interface PersonalizedInsights {
  strategyAlignment: string;
  riskAssessment: string;
  actionItems: string[];
}

// Union types for daily vs weekly data
type SynopsisEconomicEvents = EconomicEvents | WeeklyEconomicEvents;
type SynopsisTradingRecommendations = TradingRecommendations | WeeklyTradingRecommendations;

interface SynopsisData {
  marketEnvironment: MarketEnvironment;
  economicEvents: SynopsisEconomicEvents;
  earnings: Earnings;
  tradingRecommendations: SynopsisTradingRecommendations;
  personalizedInsights?: PersonalizedInsights;
  // Weekly-specific flag to help UI know which structure to expect
  viewMode?: 'daily' | 'weekly';
}

interface SynopsisMetadata {
  cached: boolean;
  qualityScore: number;
  sources: string[];
  generatedAt: string;
  dataFreshness: string;
}

interface WeekRange {
  from: string;
  to: string;
}

interface SynopsisPreferences {
  autoRefresh: boolean;
  refreshInterval: number;
  includePersonalization: boolean;
  preferredSources: string[];
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
  tradingStyle?: string;
  notificationsEnabled: boolean;
}

interface AISynopsisStore {
  // Data state
  synopsis: SynopsisData | null;
  metadata: SynopsisMetadata | null;
  preferences: SynopsisPreferences | null;
  weekRange: WeekRange | null;
  
  // UI state
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  lastUpdated: string | null;
  viewMode: 'daily' | 'weekly';
  
  // Settings state
  showSettings: boolean;
  autoRefreshEnabled: boolean;
  
  // Actions
  fetchSynopsis: (forceRefresh?: boolean) => Promise<void>;
  refreshData: () => Promise<void>;
  fetchPreferences: () => Promise<void>;
  updatePreferences: (newPreferences: Partial<SynopsisPreferences>) => Promise<void>;
  
  // UI actions
  setShowSettings: (show: boolean) => void;
  clearError: () => void;
  setAutoRefresh: (enabled: boolean) => void;
  setViewMode: (mode: 'daily' | 'weekly') => void;
}

export const useAISynopsisStore = create<AISynopsisStore>((set, get) => ({
  // Initial state
  synopsis: null,
  metadata: null,
  preferences: null,
  weekRange: null,
  isLoading: false,
  isRefreshing: false,
  error: null,
  lastUpdated: null,
  viewMode: 'daily',
  showSettings: false,
  autoRefreshEnabled: true,

  // Fetch synopsis data
  fetchSynopsis: async (forceRefresh = false) => {
    const { isLoading, isRefreshing, viewMode } = get();
    if (isLoading || isRefreshing) return;

    set({ 
      isLoading: !get().synopsis, // Only show loading if no existing data
      isRefreshing: !!get().synopsis, // Show refreshing if data exists
      error: null 
    });

    try {
      const endpoint = viewMode === 'weekly' ? '/api/ai-synopsis/weekly' : '/api/ai-synopsis/daily';
      const response = await fetch(`${endpoint}?forceRefresh=${forceRefresh}&personalized=true`, {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Debug logging to track data quality
      const hasDetailedEvents = data.synopsis?.economicEvents?.detailedEvents?.length > 0;
      const detailedEventCount = data.synopsis?.economicEvents?.detailedEvents?.length || 0;
      const upcomingEvents = data.synopsis?.economicEvents?.upcomingEvents || [];
      
      console.log('[FRONTEND] Received synopsis data:', {
        hasDetailedEvents,
        detailedEventCount,
        upcomingEvents,
        qualityScore: data.metadata?.qualityScore,
        dataFreshness: data.metadata?.dataFreshness,
        isRealData: !upcomingEvents.some((event: string) => event.includes('Consumer Price Index'))
      });
      
      // Smart caching: only update if new data is better quality
      const currentSynopsis = get().synopsis;
      const shouldKeepCurrent = currentSynopsis && 
        (currentSynopsis.economicEvents as any)?.detailedEvents?.length > 0 &&
        detailedEventCount === 0 &&
        upcomingEvents.some((event: string) => event.includes('Consumer Price Index'));
      
      if (shouldKeepCurrent) {
        console.log('[FRONTEND] Preserving higher quality cached data');
        set({
          metadata: {
            ...data.metadata,
            cached: true,
            dataFreshness: 'preserved-quality'
          },
          isLoading: false,
          isRefreshing: false,
          error: null
        });
      } else {
        set({
          synopsis: data.synopsis,
          metadata: data.metadata,
          weekRange: data.weekRange || null,
          lastUpdated: data.metadata.generatedAt,
          isLoading: false,
          isRefreshing: false,
          error: null
        });
      }

    } catch (error) {
      console.error('Failed to fetch synopsis:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch synopsis',
        isLoading: false,
        isRefreshing: false
      });
    }
  },

  // Refresh data (force refresh)
  refreshData: async () => {
    await get().fetchSynopsis(true);
  },

  // Fetch user preferences
  fetchPreferences: async () => {
    try {
      const response = await fetch('/api/ai-synopsis/preferences', {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      set({
        preferences: data.preferences,
        autoRefreshEnabled: data.preferences?.autoRefresh ?? true
      });

    } catch (error) {
      console.error('Failed to fetch preferences:', error);
      // Set default preferences on error
      set({
        preferences: {
          autoRefresh: true,
          refreshInterval: 30,
          includePersonalization: true,
          preferredSources: ['all'],
          riskTolerance: 'moderate',
          notificationsEnabled: true
        }
      });
    }
  },

  // Update user preferences
  updatePreferences: async (newPreferences) => {
    try {
      const response = await fetch('/api/ai-synopsis/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(newPreferences)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      set({
        preferences: data.preferences,
        autoRefreshEnabled: data.preferences?.autoRefresh ?? true
      });

      // If personalization settings changed, refresh synopsis
      if ('includePersonalization' in newPreferences) {
        await get().fetchSynopsis(true);
      }

    } catch (error) {
      console.error('Failed to update preferences:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to update preferences'
      });
    }
  },

  // UI actions
  setShowSettings: (show) => set({ showSettings: show }),
  
  clearError: () => set({ error: null }),
  
  setAutoRefresh: async (enabled) => {
    await get().updatePreferences({ autoRefresh: enabled });
  },

  // Set view mode and fetch appropriate data
  setViewMode: (mode) => {
    set({ viewMode: mode });
    // Fetch data for the new view mode
    get().fetchSynopsis(false);
  }
}));

// Auto-refresh functionality
let refreshInterval: NodeJS.Timeout | null = null;

// Set up auto-refresh when store is created
const startAutoRefresh = () => {
  const store = useAISynopsisStore.getState();
  
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }

  if (store.autoRefreshEnabled && store.preferences?.autoRefresh) {
    const intervalMs = (store.preferences.refreshInterval || 30) * 60 * 1000; // Convert to milliseconds
    
    refreshInterval = setInterval(() => {
      const currentStore = useAISynopsisStore.getState();
      if (currentStore.autoRefreshEnabled && !currentStore.isLoading && !currentStore.isRefreshing) {
        currentStore.fetchSynopsis(false); // Don't force refresh for auto-refresh
      }
    }, intervalMs);
  }
};

// Subscribe to preference changes to restart auto-refresh
useAISynopsisStore.subscribe((state) => {
  if (state.preferences?.autoRefresh && state.autoRefreshEnabled) {
    startAutoRefresh();
  } else if (refreshInterval) {
    clearInterval(refreshInterval);
    refreshInterval = null;
  }
});

// Cleanup on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (refreshInterval) {
      clearInterval(refreshInterval);
    }
  });
}