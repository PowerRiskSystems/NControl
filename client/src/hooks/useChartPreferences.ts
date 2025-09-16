import { useState, useEffect, useCallback } from 'react';

interface ChartPreferences {
  lastSymbol: string;
  contractType: 'mini' | 'micro';
  timeframe: '1m' | '5m' | '15m' | '1h' | '1d';
  indicators: Record<string, boolean>;
  chartZoom?: number;
  scrollPosition?: number;
}

const DEFAULT_PREFERENCES: ChartPreferences = {
  lastSymbol: 'ES',
  contractType: 'mini',
  timeframe: '5m',
  indicators: { volume: true, sma20: false, sma50: true, rsi: true },
  chartZoom: 1.0,
  scrollPosition: 0.0
};

export function useChartPreferences() {
  const [preferences, setPreferences] = useState<ChartPreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load preferences from server
  const loadPreferences = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/charts/preferences');
      
      if (!response.ok) {
        throw new Error('Failed to load preferences');
      }
      
      const data = await response.json();
      setPreferences({
        ...DEFAULT_PREFERENCES,
        ...data
      });
    } catch (err) {
      console.error('Error loading chart preferences:', err);
      setError(err instanceof Error ? err.message : 'Failed to load preferences');
      // Use default preferences on error
      setPreferences(DEFAULT_PREFERENCES);
    } finally {
      setLoading(false);
    }
  }, []);

  // Save preferences to server
  const savePreferences = useCallback(async (newPreferences: Partial<ChartPreferences>) => {
    try {
      const response = await fetch('/api/charts/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newPreferences)
      });
      
      if (!response.ok) {
        throw new Error('Failed to save preferences');
      }
      
      const savedPreferences = await response.json();
      setPreferences(savedPreferences);
    } catch (err) {
      console.error('Error saving chart preferences:', err);
      setError(err instanceof Error ? err.message : 'Failed to save preferences');
    }
  }, []);

  // Update specific preference and save
  const updatePreference = useCallback((key: keyof ChartPreferences, value: any) => {
    const newPreferences = {
      ...preferences,
      [key]: value
    };
    setPreferences(newPreferences);
    
    // Debounce saving to avoid too many API calls
    const timeoutId = setTimeout(() => {
      savePreferences({ [key]: value });
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [preferences, savePreferences]);

  // Batch update multiple preferences
  const updatePreferences = useCallback((updates: Partial<ChartPreferences>) => {
    const newPreferences = {
      ...preferences,
      ...updates
    };
    setPreferences(newPreferences);
    savePreferences(updates);
  }, [preferences, savePreferences]);

  // Load preferences on mount
  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  return {
    preferences,
    loading,
    error,
    updatePreference,
    updatePreferences,
    reloadPreferences: loadPreferences
  };
}