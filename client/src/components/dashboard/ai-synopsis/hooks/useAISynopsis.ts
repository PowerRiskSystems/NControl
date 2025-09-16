import { useState, useEffect, useCallback } from 'react';

interface SynopsisData {
  date: string;
  timestamp: string;
  marketEnvironment: {
    summary: string;
    sentiment: "Bullish" | "Bearish" | "Neutral" | "Mixed";
    vixLevel?: string;
    keyThemes: string[];
  };
  economicEvents: Array<{
    time: string;
    event: string;
    impact: "High" | "Medium" | "Low";
    consensus: string;
    previous: string;
    scenarios: {
      beat: string;
      miss: string;
    };
  }>;
  earnings: Array<{
    symbol: string;
    company: string;
    date: string;
    time: string;
    epsEstimate: string;
    revenueEstimate: string;
    keyFocus: string;
  }>;
  tradingBias: {
    recommendation: string;
    favoredSetups: string[];
    sectorsToWatch: string[];
    levelsToWatch: string[];
  };
  riskFactors: string[];
  qualityScore: number;
}

interface SynopsisMetadata {
  cached: boolean;
  qualityScore: number;
  sources: string[];
  generatedAt: string;
  dataFreshness: string;
}

interface SynopsisPreferences {
  includeEarnings: boolean;
  includeEconomicEvents: boolean;
  includeFedSpeakers: boolean;
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
  preferredMarkets: string[];
  autoRefresh: boolean;
  refreshInterval: number;
}

export const useAISynopsis = () => {
  const [synopsis, setSynopsis] = useState<SynopsisData | null>(null);
  const [metadata, setMetadata] = useState<SynopsisMetadata | null>(null);
  const [preferences, setPreferences] = useState<SynopsisPreferences | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const fetchSynopsis = useCallback(async (forceRefresh = false) => {
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/ai-synopsis/daily?force_refresh=${forceRefresh}`, {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setSynopsis(data.synopsis);
      setMetadata(data.metadata);
      setLastUpdated(data.metadata.generatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch synopsis');
      console.error('Failed to fetch synopsis:', err);
    } finally {
      setLoading(false);
    }
  }, [loading]);

  const fetchPreferences = useCallback(async () => {
    try {
      const response = await fetch('/api/ai-synopsis/preferences', {
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setPreferences(data.preferences);
    } catch (err) {
      console.error('Failed to fetch preferences:', err);
      // Set default preferences on error
      setPreferences({
        includeEarnings: true,
        includeEconomicEvents: true,
        includeFedSpeakers: true,
        riskTolerance: 'moderate',
        preferredMarkets: ['US', 'EU'],
        autoRefresh: true,
        refreshInterval: 120
      });
    }
  }, []);

  const updatePreferences = useCallback(async (newPreferences: Partial<SynopsisPreferences>) => {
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
      setPreferences(data.preferences);

      // Refresh synopsis if certain settings changed
      if ('includeEarnings' in newPreferences || 'includeEconomicEvents' in newPreferences) {
        await fetchSynopsis(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update preferences');
      console.error('Failed to update preferences:', err);
    }
  }, [fetchSynopsis]);

  const refresh = useCallback(() => {
    fetchSynopsis(true);
  }, [fetchSynopsis]);

  // Auto-fetch on mount
  useEffect(() => {
    fetchPreferences();
    fetchSynopsis();
  }, [fetchPreferences, fetchSynopsis]);

  // Smart auto-refresh - much less frequent, event-driven
  useEffect(() => {
    if (!preferences?.autoRefresh) return;

    // Check for updates every 15 minutes instead of constant interval
    // The backend smart update service determines if update is actually needed
    const interval = setInterval(() => {
      fetchSynopsis(false); // Don't force refresh - let backend decide
    }, 15 * 60 * 1000); // Check every 15 minutes

    return () => clearInterval(interval);
  }, [preferences?.autoRefresh, fetchSynopsis]);

  return {
    synopsis,
    metadata,
    preferences,
    loading,
    error,
    lastUpdated,
    refresh,
    updatePreferences,
    clearError: () => setError(null)
  };
};