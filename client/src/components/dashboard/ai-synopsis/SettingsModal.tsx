import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useAISynopsisStore } from '@/stores/ai-synopsis-store';
import { 
  Clock, 
  User, 
  Shield, 
  Bell, 
  RefreshCw,
  Database,
  AlertCircle
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { preferences, updatePreferences, fetchSynopsis } = useAISynopsisStore();
  
  // Local state for form values
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30);
  const [includePersonalization, setIncludePersonalization] = useState(true);
  const [riskTolerance, setRiskTolerance] = useState<'conservative' | 'moderate' | 'aggressive'>('moderate');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // Update local state when preferences change
  useEffect(() => {
    if (preferences) {
      setAutoRefresh(preferences.autoRefresh);
      setRefreshInterval(preferences.refreshInterval);
      setIncludePersonalization(preferences.includePersonalization);
      setRiskTolerance(preferences.riskTolerance);
      setNotificationsEnabled(preferences.notificationsEnabled);
    }
  }, [preferences]);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await updatePreferences({
        autoRefresh,
        refreshInterval,
        includePersonalization,
        riskTolerance,
        notificationsEnabled
      });
      onClose();
    } catch (error) {
      console.error('Failed to save preferences:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setAutoRefresh(true);
    setRefreshInterval(30);
    setIncludePersonalization(true);
    setRiskTolerance('moderate');
    setNotificationsEnabled(true);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            AI Synopsis Settings
          </DialogTitle>
          <DialogDescription>
            Customize how your daily trading synopsis is generated and displayed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Auto Refresh Settings */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <RefreshCw className="h-4 w-4 text-blue-600" />
                Auto Refresh
              </CardTitle>
              <CardDescription>
                Control when your synopsis updates automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-refresh">Enable Auto Refresh</Label>
                  <p className="text-sm text-gray-600">
                    Automatically fetch new data at regular intervals
                  </p>
                </div>
                <Switch
                  id="auto-refresh"
                  checked={autoRefresh}
                  onCheckedChange={setAutoRefresh}
                />
              </div>
              
              {autoRefresh && (
                <div className="space-y-2">
                  <Label htmlFor="refresh-interval">Refresh Interval</Label>
                  <Select 
                    value={refreshInterval.toString()} 
                    onValueChange={(value) => setRefreshInterval(parseInt(value))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">Every 15 minutes</SelectItem>
                      <SelectItem value="30">Every 30 minutes</SelectItem>
                      <SelectItem value="60">Every hour</SelectItem>
                      <SelectItem value="120">Every 2 hours</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500">
                    More frequent updates may hit API rate limits
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Personalization Settings */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-green-600" />
                Personalization
              </CardTitle>
              <CardDescription>
                Include your trading history and preferences in the analysis.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="personalization">Include Personal Trading Analysis</Label>
                  <p className="text-sm text-gray-600">
                    Use your trading history to provide personalized insights
                  </p>
                </div>
                <Switch
                  id="personalization"
                  checked={includePersonalization}
                  onCheckedChange={setIncludePersonalization}
                />
              </div>
              
              {includePersonalization && (
                <div className="space-y-2">
                  <Label htmlFor="risk-tolerance">Risk Tolerance</Label>
                  <Select 
                    value={riskTolerance} 
                    onValueChange={(value: 'conservative' | 'moderate' | 'aggressive') => setRiskTolerance(value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="conservative">
                        <div className="flex items-center gap-2">
                          <Shield className="h-3 w-3 text-blue-600" />
                          Conservative
                        </div>
                      </SelectItem>
                      <SelectItem value="moderate">
                        <div className="flex items-center gap-2">
                          <Shield className="h-3 w-3 text-yellow-600" />
                          Moderate
                        </div>
                      </SelectItem>
                      <SelectItem value="aggressive">
                        <div className="flex items-center gap-2">
                          <Shield className="h-3 w-3 text-red-600" />
                          Aggressive
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500">
                    Influences risk assessment and recommendations
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Data Sources */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="h-4 w-4 text-purple-600" />
                Data Sources
              </CardTitle>
              <CardDescription>
                Information about the data sources used in your synopsis.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                <Badge variant="secondary" className="justify-center">News APIs</Badge>
                <Badge variant="secondary" className="justify-center">Economic Calendar</Badge>
                <Badge variant="secondary" className="justify-center">Earnings Data</Badge>
                <Badge variant="secondary" className="justify-center">Market Sentiment</Badge>
                <Badge variant="secondary" className="justify-center">Free Sources</Badge>
                <Badge variant="secondary" className="justify-center">Real-time Data</Badge>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                All data sources are automatically included for comprehensive analysis
              </p>
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-orange-600" />
                Notifications
              </CardTitle>
              <CardDescription>
                Alert preferences for synopsis updates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="notifications">Enable Notifications</Label>
                  <p className="text-sm text-gray-600">
                    Get notified when new synopsis is generated
                  </p>
                </div>
                <Switch
                  id="notifications"
                  checked={notificationsEnabled}
                  onCheckedChange={setNotificationsEnabled}
                />
              </div>
              
              {!notificationsEnabled && (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-md">
                  <div className="flex items-center gap-2 text-sm text-yellow-800">
                    <AlertCircle className="h-3 w-3" />
                    You won't receive alerts about synopsis updates
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Usage Information */}
          <Card className="border-blue-200 bg-blue-50/50">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Clock className="h-3 w-3 text-blue-600" />
                Usage Information
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-blue-800 space-y-1">
              <p>• Synopsis data is cached for 30 minutes to optimize performance</p>
              <p>• Personalized insights use your last 30 days of trading history</p>
              <p>• API calls are rate-limited to prevent service interruptions</p>
              <p>• All data is encrypted and never shared with third parties</p>
            </CardContent>
          </Card>
        </div>

        <Separator />

        <DialogFooter className="flex justify-between">
          <Button 
            variant="outline" 
            onClick={handleReset}
            disabled={isLoading}
          >
            Reset to Defaults
          </Button>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              onClick={onClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSave}
              disabled={isLoading}
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}